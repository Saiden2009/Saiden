"""Мост между группой Telegram и каналом Discord. Настройка описана в README.md."""

import asyncio
import html
import io
import logging
import os
import re
import sqlite3
import sys
from pathlib import Path

import discord
from aiogram import Bot, Dispatcher
from aiogram.exceptions import TelegramBadRequest, TelegramRetryAfter, TelegramUnauthorizedError
from aiogram.filters import Command
from aiogram.types import BufferedInputFile, LinkPreviewOptions, Message, ReplyParameters
from aiogram.utils.text_decorations import MarkdownDecoration
from dotenv import load_dotenv

log = logging.getLogger("bridge")
HERE = Path(__file__).resolve().parent

MB = 1024 * 1024
TG_DOWNLOAD_LIMIT = 20 * MB  # больше Telegram ботам не отдаёт
TG_UPLOAD_LIMIT = 50 * MB
TG_PHOTO_LIMIT = 10 * MB
DISCORD_UPLOAD_LIMIT = 10 * MB  # сервер без бустов
TEXT_LIMIT = 1900  # у Discord предел 2000 символов
CAPTION_LIMIT = 1000  # у Telegram предел подписи 1024
WEBHOOK_NAME = "Telegram bridge"


# ---------- Память: какое сообщение чему соответствует ----------

class Links:
    """Нужна, чтобы работали ответы, правки и удаления."""

    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS links ("
            "id INTEGER PRIMARY KEY, origin TEXT, tg_id INTEGER, dc_id INTEGER, kind TEXT)"
        )
        self.db.execute("CREATE INDEX IF NOT EXISTS by_tg ON links(tg_id)")
        self.db.execute("CREATE INDEX IF NOT EXISTS by_dc ON links(dc_id)")
        self.db.commit()

    def add(self, origin, tg_id, dc_id, kind="text"):
        self.db.execute(
            "INSERT INTO links(origin, tg_id, dc_id, kind) VALUES (?, ?, ?, ?)",
            (origin, tg_id, dc_id, kind),
        )
        self.db.commit()

    def to_discord(self, tg_id):
        row = self.db.execute(
            "SELECT dc_id FROM links WHERE tg_id = ? ORDER BY id", (tg_id,)
        ).fetchone()
        return row and row[0]

    def to_telegram(self, dc_id):
        row = self.db.execute(
            "SELECT tg_id FROM links WHERE dc_id = ? ORDER BY id", (dc_id,)
        ).fetchone()
        return row and row[0]

    def copies_in_discord(self, tg_id):
        rows = self.db.execute(
            "SELECT dc_id FROM links WHERE origin = 'tg' AND tg_id = ? ORDER BY id", (tg_id,)
        )
        return [r[0] for r in rows]

    def copies_in_telegram(self, dc_id):
        return self.db.execute(
            "SELECT tg_id, kind FROM links WHERE origin = 'dc' AND dc_id = ? ORDER BY id", (dc_id,)
        ).fetchall()

    def remove(self, tg_id, dc_id):
        self.db.execute("DELETE FROM links WHERE tg_id = ? AND dc_id = ?", (tg_id, dc_id))
        self.db.commit()


# ---------- Текст ----------

class DiscordMarkdown(MarkdownDecoration):
    """Переводит оформление Telegram в разметку Discord."""

    def bold(self, value):
        return f"**{value}**"

    def italic(self, value):
        return f"*{value}*"

    def strikethrough(self, value):
        return f"~~{value}~~"

    def custom_emoji(self, value, custom_emoji_id):
        return value

    def blockquote(self, value):
        return "\n".join("> " + line for line in value.splitlines())

    def expandable_blockquote(self, value):
        return self.blockquote(value)

    def date_time(self, value, *args, **kwargs):
        return value

    # Внутри кода Discord показывает экранирующие слеши как есть, поэтому убираем их
    def code(self, value):
        return f"`{unescape(value)}`"

    def pre(self, value):
        return f"```\n{unescape(value)}\n```"

    def pre_language(self, value, language):
        return f"```{language}\n{unescape(value)}\n```"

    def quote(self, value):
        return discord.utils.escape_markdown(value)


discord_markdown = DiscordMarkdown()


def escape(text):
    return discord.utils.escape_markdown(text)


def unescape(text):
    return re.sub(r"\\([^a-zA-Z0-9\s])", r"\1", text)


def split_text(text, limit=TEXT_LIMIT):
    """Режет длинный текст на части, по возможности по строкам или пробелам."""
    parts = []
    while len(text) > limit:
        cut = max(text.rfind("\n", 0, limit), text.rfind(" ", 0, limit))
        if cut < limit // 2:
            cut = limit
        parts.append(text[:cut])
        text = text[cut:].lstrip()
    parts.append(text)
    return parts


def tg_length(text):
    """Telegram считает длину в UTF-16: многие эмодзи занимают две единицы."""
    return len(text.encode("utf-16-le")) // 2


def tg_author(message):
    if message.sender_chat:  # анонимный админ или пост канала
        return message.sender_chat.title or "Telegram"
    return message.from_user.full_name if message.from_user else "Telegram"


def webhook_name(name):
    """Discord не разрешает слова discord и clyde в имени вебхука."""
    name = re.sub(r"(?i)(d)(iscord)|(c)(lyde)", lambda m: (m[1] or m[3]) + "." + (m[2] or m[4]), name)
    return f"{name.strip()[:70] or 'Telegram'} (TG)"


# ---------- Мост ----------

class Bridge:
    def __init__(self, bot, webhook, links, chat_id, topic_id=None, guild_id=0, channel_id=0):
        self.bot = bot
        self.webhook = webhook
        self.links = links
        self.chat_id = chat_id
        self.topic_id = topic_id
        self.guild_id = guild_id
        self.channel_id = channel_id
        self.lock = asyncio.Lock()  # сохраняет порядок сообщений

    # ----- Telegram -> Discord -----

    def is_our_chat(self, message):
        if message.chat.id != self.chat_id:
            return False
        return self.topic_id is None or message.message_thread_id == self.topic_id

    @staticmethod
    def tg_media(message):
        """Возвращает (файл, имя файла) или None."""
        if message.photo:
            return message.photo[-1], "photo.jpg"
        if message.sticker:
            if message.sticker.is_animated:
                return None  # формат .tgs Discord не показывает
            return message.sticker, "sticker.webm" if message.sticker.is_video else "sticker.webp"
        if message.voice:
            return message.voice, "voice.ogg"
        if message.video_note:
            return message.video_note, "video_note.mp4"
        for media, default in (
            (message.animation, "animation.mp4"),
            (message.video, "video.mp4"),
            (message.audio, "audio.mp3"),
            (message.document, "file"),
        ):
            if media:
                return media, media.file_name or default
        return None

    def tg_text(self, message):
        """Текст для Discord. None, если это служебное сообщение."""
        body = message.text or message.caption or ""
        if body:
            body = discord_markdown.unparse(body, message.entities or message.caption_entities)
        elif message.sticker and message.sticker.is_animated:
            body = f"{message.sticker.emoji or ''} [стикер]".strip()
        elif message.poll:
            options = "\n".join("• " + escape(o.text) for o in message.poll.options)
            body = f"📊 Опрос: {escape(message.poll.question)}\n{options}"
        elif message.location:
            place = message.location
            body = f"📍 https://maps.google.com/?q={place.latitude},{place.longitude}"
        elif message.contact:
            body = "[контакт]"
        elif not self.tg_media(message):
            return None

        if message.forward_origin:
            body = f"-# переслано\n{body}"

        reply = message.reply_to_message
        if reply and not reply.forum_topic_created:
            quote = " ".join((reply.text or reply.caption or "[вложение]").split())
            quote = quote[:80] + ("…" if len(quote) > 80 else "")
            # Сообщения самого бота уже начинаются с имени автора из Discord
            is_ours = reply.from_user and reply.from_user.id == self.bot.id
            if not is_ours:
                quote = f"{tg_author(reply)}: {quote}"
            line = "↪ " + escape(quote)
            target = self.links.to_discord(reply.message_id)
            if target:
                url = f"https://discord.com/channels/{self.guild_id}/{self.channel_id}/{target}"
                line += f" [перейти](<{url}>)"
            body = f"> {line}\n{body}"
        return body

    async def send_to_discord(self, name, text, file=None):
        args = {"content": text, "username": webhook_name(name), "wait": True,
                "allowed_mentions": discord.AllowedMentions.none()}
        if file:
            args["file"] = file
        return await self.webhook.send(**args)

    async def on_tg_message(self, message):
        if not self.is_our_chat(message):
            return
        text = self.tg_text(message)
        if text is None:
            return
        async with self.lock:
            file = None
            media = self.tg_media(message)
            if media:
                item, filename = media
                file, problem = await self.download_from_tg(item, filename)
                if problem:
                    text = f"{text}\n{problem}".strip()
            name = tg_author(message)
            for part in split_text(text):
                try:
                    sent = await self.send_to_discord(name, part, file)
                except discord.HTTPException as error:
                    if error.status != 413:
                        raise
                    note = f"{part}\n[файл слишком большой для Discord]".strip()
                    sent = await self.send_to_discord(name, note)
                file = None  # файл прикладываем только к первой части
                self.links.add("tg", message.message_id, sent.id)

    async def download_from_tg(self, item, filename):
        limit = min(TG_DOWNLOAD_LIMIT, DISCORD_UPLOAD_LIMIT)
        shown = escape(filename)
        if (item.file_size or 0) > limit:
            return None, f"[файл «{shown}» больше {limit // MB} МБ, не переслан]"
        try:
            data = await self.bot.download(item, destination=io.BytesIO())
        except Exception as error:
            # Без подробностей: в тексте ошибки может быть ссылка с токеном
            log.error("Не удалось скачать файл из Telegram: %s", type(error).__name__)
            return None, f"[файл «{shown}» не удалось скачать]"
        data.seek(0)
        return discord.File(data, filename=filename), None

    async def on_tg_edit(self, message):
        if not self.is_our_chat(message):
            return
        async with self.lock:
            copies = self.links.copies_in_discord(message.message_id)
            text = self.tg_text(message)
            if not copies or text is None:
                return
            parts = split_text(text)
            for dc_id, part in zip(copies, parts):
                await self.webhook.edit_message(
                    dc_id, content=part, allowed_mentions=discord.AllowedMentions.none()
                )
            for part in parts[len(copies):]:
                sent = await self.send_to_discord(tg_author(message), part)
                self.links.add("tg", message.message_id, sent.id)
            for dc_id in copies[len(parts):]:
                await self.webhook.delete_message(dc_id)
                self.links.remove(message.message_id, dc_id)

    # ----- Discord -> Telegram -----

    async def tg_call(self, make_request):
        """Если Telegram просит подождать, ждём и повторяем."""
        while True:
            try:
                return await make_request()
            except TelegramRetryAfter as error:
                log.warning("Telegram просит подождать %s с", error.retry_after)
                await asyncio.sleep(error.retry_after + 1)

    @staticmethod
    def dc_parts(message):
        """Собирает текст и вложения, в том числе у пересланных сообщений."""
        text = message.clean_content
        files = list(message.attachments)
        stickers = list(message.stickers)
        for snapshot in message.message_snapshots:
            text = f"{text}\n[переслано] {snapshot.content}".strip()
            files += snapshot.attachments
            stickers += snapshot.stickers
        text = re.sub(r"<a?(:\w+:)\d+>", r"\1", text)  # свои эмодзи сервера
        for sticker in stickers:
            text = f"{text}\n[стикер: {sticker.name}]".strip()
        return text, files

    @staticmethod
    def tg_html(name, text):
        header = f"<b>{html.escape(name)} (Discord):</b>"
        return f"{header}\n{html.escape(text)}" if text else header

    def target(self, reply_to=None):
        args = {"chat_id": self.chat_id}
        if self.topic_id is not None:
            args["message_thread_id"] = self.topic_id
        if reply_to:
            args["reply_parameters"] = ReplyParameters(
                message_id=reply_to, allow_sending_without_reply=True
            )
        return args

    async def send_text_to_tg(self, text, reply_to=None):
        return await self.tg_call(lambda: self.bot.send_message(
            text=text, parse_mode="HTML",
            link_preview_options=LinkPreviewOptions(prefer_small_media=True),
            **self.target(reply_to),
        ))

    async def send_file_to_tg(self, attachment, caption, reply_to=None):
        data = await attachment.read()
        file = BufferedInputFile(data, attachment.filename)
        kind = attachment.content_type or ""
        args = {"caption": caption, "parse_mode": "HTML", **self.target(reply_to)}
        send = None
        if kind == "image/gif":
            send = lambda: self.bot.send_animation(animation=file, **args)
        elif kind.startswith("image/") and "svg" not in kind and len(data) <= TG_PHOTO_LIMIT:
            send = lambda: self.bot.send_photo(photo=file, **args)
        elif kind.startswith("video/"):
            send = lambda: self.bot.send_video(video=file, **args)
        elif kind.startswith("audio/ogg"):
            send = lambda: self.bot.send_voice(voice=file, **args)
        elif kind.startswith("audio/"):
            send = lambda: self.bot.send_audio(audio=file, **args)
        if send:
            try:
                return await self.tg_call(send)
            except TelegramBadRequest as error:
                log.warning("Telegram не принял файл (%s), отправляю документом", error.message)
        return await self.tg_call(lambda: self.bot.send_document(document=file, **args))

    async def on_dc_message(self, message):
        # Сообщения ботов и вебхуков пропускаем, иначе мост зациклится
        if message.channel.id != self.channel_id or message.author.bot or message.webhook_id:
            return
        if message.type not in (discord.MessageType.default, discord.MessageType.reply):
            return
        async with self.lock:
            text, attachments = self.dc_parts(message)
            files = []
            for item in attachments:
                if item.size > TG_UPLOAD_LIMIT:
                    note = f"[файл «{item.filename}» больше {TG_UPLOAD_LIMIT // MB} МБ, не переслан]"
                    text = f"{text}\n{note}".strip()
                else:
                    files.append(item)
            if not text and not files:
                return
            name = message.author.display_name
            reply_to = None
            if message.type == discord.MessageType.reply and message.reference:
                reply_to = self.links.to_telegram(message.reference.message_id)

            caption = self.tg_html(name, text)
            caption_fits = bool(files) and tg_length(f"{name} (Discord):\n{text}") <= CAPTION_LIMIT
            if not caption_fits:
                for part in split_text(text):
                    sent = await self.send_text_to_tg(self.tg_html(name, part), reply_to)
                    self.links.add("dc", sent.message_id, message.id, "text")
                    reply_to = None
            for index, item in enumerate(files):
                with_caption = caption_fits and index == 0
                try:
                    sent = await self.send_file_to_tg(item, caption if with_caption else None, reply_to)
                    kind = "caption" if with_caption else "file"
                except Exception:
                    log.exception("Не удалось переслать файл из Discord")
                    note = f"[файл «{item.filename}» не удалось переслать]"
                    body = f"{text}\n{note}".strip() if with_caption else note
                    sent = await self.send_text_to_tg(self.tg_html(name, body), reply_to)
                    kind = "text" if with_caption else "file"
                self.links.add("dc", sent.message_id, message.id, kind)
                reply_to = None

    async def on_dc_edit(self, message):
        if message.channel.id != self.channel_id or message.author.bot or message.webhook_id:
            return
        async with self.lock:
            copies = self.links.copies_in_telegram(message.id)
            if not copies:
                return
            text, _ = self.dc_parts(message)
            name = message.author.display_name
            captions = [tg_id for tg_id, kind in copies if kind == "caption"]
            texts = [tg_id for tg_id, kind in copies if kind == "text"]
            if captions:
                room = CAPTION_LIMIT - tg_length(f"{name} (Discord):\n") - 1
                if tg_length(text) > room:
                    text = text.encode("utf-16-le")[:room * 2].decode("utf-16-le", "ignore") + "…"
                await self.edit_in_tg(lambda: self.bot.edit_message_caption(
                    chat_id=self.chat_id, message_id=captions[0],
                    caption=self.tg_html(name, text), parse_mode="HTML",
                ))
                return
            parts = split_text(text)
            for tg_id, part in zip(texts, parts):
                body = self.tg_html(name, part)
                await self.edit_in_tg(lambda: self.bot.edit_message_text(
                    chat_id=self.chat_id, message_id=tg_id, text=body, parse_mode="HTML",
                ))
            for part in parts[len(texts):]:
                sent = await self.send_text_to_tg(self.tg_html(name, part))
                self.links.add("dc", sent.message_id, message.id, "text")
            for tg_id in texts[len(parts):]:
                await self.tg_call(lambda: self.bot.delete_message(self.chat_id, tg_id))
                self.links.remove(tg_id, message.id)

    async def edit_in_tg(self, request):
        try:
            await self.tg_call(request)
        except TelegramBadRequest as error:
            # Discord шлёт «правку» и тогда, когда просто подгрузил превью ссылки
            if "not modified" not in error.message:
                raise

    async def on_dc_delete(self, dc_id):
        async with self.lock:
            for tg_id, _ in self.links.copies_in_telegram(dc_id):
                await self.tg_call(lambda: self.bot.delete_message(self.chat_id, tg_id))
                self.links.remove(tg_id, dc_id)


# ---------- Запуск ----------

async def guarded(action):
    """Ошибка в одном сообщении не должна останавливать мост."""
    try:
        await action
    except Exception:
        log.exception("Сообщение не обработано")


class DiscordClient(discord.Client):
    bridge = None

    async def on_ready(self):
        log.info("Discord подключён как %s", self.user)

    async def on_message(self, message):
        await guarded(self.bridge.on_dc_message(message))

    async def on_raw_message_edit(self, payload):
        await guarded(self.bridge.on_dc_edit(payload.message))

    async def on_raw_message_delete(self, payload):
        if payload.channel_id == self.bridge.channel_id:
            await guarded(self.bridge.on_dc_delete(payload.message_id))


async def get_webhook(channel, me):
    for webhook in await channel.webhooks():
        if webhook.user and webhook.user.id == me.id and webhook.token:
            return webhook
    return await channel.create_webhook(name=WEBHOOK_NAME)


def read_number(name, required=True):
    value = os.getenv(name, "").strip()
    if not value and not required:
        return None
    try:
        return int(value)
    except ValueError:
        sys.exit(f"В файле .env параметр {name} должен быть числом")


def read_token(name):
    value = os.getenv(name, "").strip()
    if not value:
        sys.exit(f"В файле .env не заполнен {name}")
    return value


async def main():
    load_dotenv(HERE / ".env")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("aiogram.event").setLevel(logging.WARNING)

    bot = Bot(read_token("TG_TOKEN"))
    chat_id = read_number("TG_CHAT_ID", required=False)
    dp = Dispatcher()

    @dp.message(Command("id"))
    async def show_id(message: Message):
        text = f"TG_CHAT_ID={message.chat.id}"
        if message.is_topic_message:
            text += f"\nTG_TOPIC_ID={message.message_thread_id}"
        await message.reply(text)

    async def poll():
        # По одному сообщению за раз, чтобы не нарушался порядок
        await dp.start_polling(
            bot, handle_as_tasks=False, handle_signals=False,
            allowed_updates=["message", "edited_message"],
        )

    async with bot:
        me = await bot.get_me()
        log.info("Telegram подключён как @%s", me.username)
        if chat_id is None:
            log.info("TG_CHAT_ID пуст. Напишите в группе /id, впишите число в .env и перезапустите")
            await poll()
            return
        if not me.can_read_all_group_messages:
            log.warning("Privacy Mode включён: бот увидит все сообщения, только если он админ группы")

        discord_token = read_token("DISCORD_TOKEN")
        channel_id = read_number("DISCORD_CHANNEL_ID")
        topic_id = read_number("TG_TOPIC_ID", required=False)
        intents = discord.Intents.default()
        intents.message_content = True

        async with DiscordClient(intents=intents) as client:
            await client.login(discord_token)
            channel = await client.fetch_channel(channel_id)
            if not isinstance(channel, discord.TextChannel):
                sys.exit("DISCORD_CHANNEL_ID должен указывать на обычный текстовый канал")
            webhook = await get_webhook(channel, client.user)
            bridge = Bridge(bot, webhook, Links(HERE / "bridge.db"), chat_id, topic_id,
                            channel.guild.id, channel.id)
            client.bridge = bridge

            @dp.message()
            async def tg_message(message: Message):
                if message.migrate_to_chat_id and message.chat.id == bridge.chat_id:
                    bridge.chat_id = message.migrate_to_chat_id
                    log.warning("ID группы изменился! Впишите в .env TG_CHAT_ID=%s", bridge.chat_id)
                    return
                await guarded(bridge.on_tg_message(message))

            @dp.edited_message()
            async def tg_edit(message: Message):
                await guarded(bridge.on_tg_edit(message))

            await asyncio.gather(client.connect(), poll())


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Остановлено")
    except TelegramUnauthorizedError:
        sys.exit("Telegram не принял TG_TOKEN: проверьте его в .env")
    except discord.LoginFailure:
        sys.exit("Discord не принял DISCORD_TOKEN: проверьте его в .env")
    except discord.PrivilegedIntentsRequired:
        sys.exit("Включите Message Content Intent: Discord Developer Portal, раздел Bot")
    except discord.NotFound:
        sys.exit("Канал Discord не найден: проверьте DISCORD_CHANNEL_ID")
    except discord.Forbidden:
        sys.exit("Боту Discord не хватает прав: нужны просмотр канала и управление вебхуками")
