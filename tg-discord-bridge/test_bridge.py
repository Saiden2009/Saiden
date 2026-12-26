"""Проверка логики моста без настоящих токенов: pip install pytest && pytest"""

import asyncio
from types import SimpleNamespace as NS

import discord
import pytest
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import Message

import bridge as b


class FakeWebhook:
    def __init__(self):
        self.sent, self.edits, self.deleted = [], [], []

    async def send(self, **kw):
        self.sent.append(kw)
        return NS(id=9000 + len(self.sent))

    async def edit_message(self, id, **kw):
        self.edits.append((id, kw["content"]))

    async def delete_message(self, id):
        self.deleted.append(id)


class FakeBot:
    id = 777

    def __init__(self):
        self.calls, self.fail = [], set()

    async def download(self, item, destination):
        destination.write(b"data")
        return destination

    def __getattr__(self, name):
        if not name.startswith(("send_", "edit_", "delete_")):
            raise AttributeError(name)

        async def call(*args, **kw):
            if name in self.fail:
                raise TelegramBadRequest(method=None, message="bad")
            self.calls.append((name, args, kw))
            return NS(message_id=500 + len(self.calls))
        return call


@pytest.fixture
def br():
    return b.Bridge(FakeBot(), FakeWebhook(), b.Links(":memory:"), -100, None, 1, 2)


def tg(id=1, chat=-100, name="Иван", **kw):
    return Message.model_validate({
        "message_id": id, "date": 0, "chat": {"id": chat, "type": "supergroup", "title": "g"},
        "from": {"id": 5, "is_bot": False, "first_name": name}, **kw})


def dc(id=10, text="", files=(), type=discord.MessageType.default, ref=None, bot=False, webhook=None):
    return NS(id=id, clean_content=text, attachments=list(files), stickers=[], message_snapshots=[],
              channel=NS(id=2), author=NS(bot=bot, display_name="Bob"), webhook_id=webhook,
              type=type, reference=ref and NS(message_id=ref))


def attachment(kind, size=4):
    async def read():
        return b"data"
    return NS(filename="f.bin", content_type=kind, size=size, read=read)


run = asyncio.run


def test_tg_text_and_formatting(br):
    run(br.on_tg_message(tg(text="жир a_b", entities=[{"type": "bold", "offset": 0, "length": 3}])))
    sent = br.webhook.sent[0]
    assert sent["content"] == r"**жир** a\_b"
    assert sent["username"] == "Иван (TG)"
    assert sent["allowed_mentions"].everyone is False


def test_url_is_not_broken(br):
    url = "https://e.com/a_b_c"
    run(br.on_tg_message(tg(text=url, entities=[{"type": "url", "offset": 0, "length": len(url)}])))
    assert br.webhook.sent[0]["content"] == url


def test_every_entity_type_renders(br):
    for kind in ("italic", "underline", "strikethrough", "spoiler", "code", "pre", "blockquote",
                 "expandable_blockquote", "mention", "hashtag"):
        run(br.on_tg_message(tg(text="abc", entities=[{"type": kind, "offset": 0, "length": 3}])))
        assert "abc" in br.webhook.sent[-1]["content"]


def test_code_has_no_extra_slashes(br):
    text = r"a_b*c \d"
    for kind in ("code", "pre"):
        run(br.on_tg_message(tg(text=text, entities=[{"type": kind, "offset": 0, "length": len(text)}])))
        assert text in br.webhook.sent[-1]["content"]


def test_other_chat_and_service_ignored(br):
    run(br.on_tg_message(tg(chat=-5, text="x")))
    run(br.on_tg_message(tg(new_chat_title="new")))
    assert br.webhook.sent == []


def test_topic_filter(br):
    br.topic_id = 7
    run(br.on_tg_message(tg(text="no", message_thread_id=8)))
    run(br.on_tg_message(tg(text="yes", message_thread_id=7)))
    assert [s["content"] for s in br.webhook.sent] == ["yes"]


def test_tg_photo_and_big_file(br):
    photo = {"file_id": "a", "file_unique_id": "b", "width": 1, "height": 1}
    run(br.on_tg_message(tg(photo=[photo], caption="cap")))
    assert br.webhook.sent[0]["file"].filename == "photo.jpg"
    doc = {"file_id": "a", "file_unique_id": "b", "file_name": "big.zip", "file_size": 11 * b.MB}
    run(br.on_tg_message(tg(document=doc)))
    assert "file" not in br.webhook.sent[1] and "больше 10 МБ" in br.webhook.sent[1]["content"]


def test_long_text_edit_grows_and_shrinks(br):
    run(br.on_tg_message(tg(text="а " * 2000)))
    assert len(br.webhook.sent) == 3
    assert all(len(s["content"]) <= 2000 for s in br.webhook.sent)
    run(br.on_tg_edit(tg(text="short")))
    assert br.webhook.edits == [(9001, "short")] and br.webhook.deleted == [9002, 9003]
    run(br.on_tg_edit(tg(text="б " * 1500)))
    assert len(br.webhook.sent) == 4


def test_replies_both_ways(br):
    run(br.on_tg_message(tg(1, text="hi")))
    run(br.on_dc_message(dc(10, "yo", type=discord.MessageType.reply, ref=9001)))
    assert br.bot.calls[0][2]["reply_parameters"].message_id == 1
    original = tg(501, text="Bob (Discord):\nyo").model_dump(by_alias=True, exclude_none=True)
    original["from"]["id"] = 777
    run(br.on_tg_message(tg(2, text="ok", reply_to_message=original)))
    content = br.webhook.sent[1]["content"]
    assert "channels/1/2/10" in content and content.endswith("\nok") and "Иван" not in content


def test_dc_html_escaped_and_loops_blocked(br):
    run(br.on_dc_message(dc(text="<b> & <:cat:123>")))
    assert br.bot.calls[0][2]["text"] == "<b>Bob (Discord):</b>\n&lt;b&gt; &amp; :cat:"
    run(br.on_dc_message(dc(text="x", bot=True)))
    run(br.on_dc_message(dc(text="x", webhook=1)))
    assert len(br.bot.calls) == 1


@pytest.mark.parametrize("kind,method", [
    ("image/png", "send_photo"), ("image/gif", "send_animation"), ("video/mp4", "send_video"),
    ("audio/ogg", "send_voice"), ("audio/mpeg", "send_audio"), (None, "send_document")])
def test_dc_files(br, kind, method):
    run(br.on_dc_message(dc(text="t", files=[attachment(kind)])))
    assert br.bot.calls[0][0] == method


def test_dc_photo_falls_back_to_document(br):
    br.bot.fail.add("send_photo")
    run(br.on_dc_message(dc(files=[attachment("image/png")])))
    assert br.bot.calls[0][0] == "send_document"


def test_dc_long_text_with_file(br):
    run(br.on_dc_message(dc(text="a " * 700, files=[attachment(None)])))
    assert [c[0] for c in br.bot.calls] == ["send_message", "send_document"]


def test_dc_edit_and_delete(br):
    run(br.on_dc_message(dc(text="t", files=[attachment(None), attachment(None)])))
    run(br.on_dc_edit(dc(text="t2")))
    assert br.bot.calls[2][0] == "edit_message_caption"
    run(br.on_dc_delete(10))
    assert [c[1][1] for c in br.bot.calls[3:]] == [501, 502]


def test_deleting_copy_keeps_tg_original(br):
    run(br.on_tg_message(tg(text="hi")))
    run(br.on_dc_delete(9001))
    assert br.bot.calls == []


def test_forbidden_webhook_words():
    assert "discord" not in b.webhook_name("Discord Fan").lower()
    assert "clyde" not in b.webhook_name("CLYDE").lower()
