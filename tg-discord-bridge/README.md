# Мост Telegram ↔ Discord

Бот соединяет одну группу Telegram с одним каналом Discord: сообщение из одного места сразу появляется в другом.

**Переносит:** текст, фото, видео, файлы, голосовые, кружки, стикеры, ответы и правки. Если удалить сообщение в Discord, его копия удалится и в Telegram.

## Шаг 1. Бот в Telegram

1. Откройте [@BotFather](https://t.me/BotFather) и отправьте `/newbot`.
2. Придумайте имя и адрес, который заканчивается на `bot`.
3. BotFather пришлёт **токен** вида `123456:ABC...`. Сохраните его.
4. Отправьте `/setprivacy`, выберите своего бота и нажмите **Disable**. Без этого бот не увидит обычные сообщения.
5. Добавьте бота в группу. Если он уже был в ней, удалите его и добавьте снова: иначе настройка не подействует.

## Шаг 2. Бот в Discord

1. Откройте <https://discord.com/developers/applications> и нажмите **New Application**.
2. В разделе **Bot** нажмите **Reset Token** и сохраните **токен**.
3. Там же включите **Message Content Intent** и сохраните изменения.
4. В разделе **General Information** скопируйте **Application ID**.
5. Вставьте его в эту ссылку вместо `ВАШ_ID` и откройте её в браузере:

   ```
   https://discord.com/oauth2/authorize?client_id=ВАШ_ID&scope=bot&permissions=536937472
   ```

6. Выберите сервер и подтвердите. Для этого на сервере нужно право «Управлять сервером». Бот получит три права: видеть каналы, читать историю и управлять вебхуками.
7. Узнайте ID канала: в настройках Discord включите **Расширенные → Режим разработчика**, затем нажмите правой кнопкой на нужный текстовый канал → **Копировать ID канала**.

Если канал закрытый, добавьте бота в его права доступа отдельно.

## Шаг 3. Установка

Нужен [Python](https://www.python.org/downloads/) 3.10 или новее. На Windows при установке отметьте **Add Python to PATH**.

Скачайте папку `tg-discord-bridge`, откройте в ней терминал и выполните команды.

**Windows**

```bat
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
notepad .env
```

**Linux / macOS**

```bash
python3 -m venv venv
venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
nano .env
```

## Шаг 4. Настройка

1. Впишите в `.env` значения `TG_TOKEN`, `DISCORD_TOKEN` и `DISCORD_CHANNEL_ID`. `TG_CHAT_ID` пока оставьте пустым.
2. Запустите бота:
   - Windows: `venv\Scripts\python bridge.py`
   - Linux / macOS: `venv/bin/python bridge.py`
3. Напишите в группе Telegram `/id`. Бот ответит строкой вида `TG_CHAT_ID=-100123456789`.
4. Остановите бота (`Ctrl+C`), впишите эту строку в `.env` и запустите его снова.

Когда появится `Discord подключён как ...`, напишите что-нибудь в обе группы и проверьте.

**Токены никому не показывайте.** Если токен утёк, смените его: в Telegram командой `/revoke` у BotFather, в Discord кнопкой **Reset Token**.

## Шаг 5. Чтобы работал всегда

Мост работает, пока запущена программа. Для постоянной работы подойдёт самый дешёвый VPS с Ubuntu или Debian. Берите сервер там, где Telegram и Discord не заблокированы.

1. Установите Python: `sudo apt update && sudo apt install -y python3-venv`
2. Положите папку в `/opt/tg-discord-bridge` и повторите в ней шаги 3 и 4.
3. Заведите для бота отдельного пользователя и отдайте ему папку:

   ```bash
   sudo useradd --system bridge
   sudo chown -R bridge /opt/tg-discord-bridge
   sudo chmod 600 /opt/tg-discord-bridge/.env
   ```

4. Создайте файл командой `sudo nano /etc/systemd/system/bridge.service`:

   ```ini
   [Unit]
   Description=Telegram-Discord bridge
   After=network-online.target
   Wants=network-online.target

   [Service]
   User=bridge
   WorkingDirectory=/opt/tg-discord-bridge
   ExecStart=/opt/tg-discord-bridge/venv/bin/python bridge.py
   Restart=always
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   ```

5. Включите автозапуск: `sudo systemctl enable --now bridge`
6. Посмотреть журнал: `sudo journalctl -u bridge -f`

Одновременно должна работать только одна копия бота.

## Если не работает

| Что видно | Что делать |
|---|---|
| Из Telegram ничего не приходит | Отключите privacy (шаг 1, пункт 4), удалите бота из группы и добавьте снова |
| `Включите Message Content Intent` | Шаг 2, пункт 3 |
| `Боту Discord не хватает прав` | Снова откройте ссылку из шага 2 и проверьте права бота в самом канале |
| `Канал Discord не найден` | Проверьте `DISCORD_CHANNEL_ID`: нужен ID канала, а не сервера |
| `terminated by other getUpdates request` | Запущены две копии бота, остановите одну |
| `ID группы изменился` | Впишите в `.env` новое число из журнала |
| `TelegramNetworkError` или таймаут | Telegram или Discord недоступен из вашей сети |

## Ограничения

- Удаление в Telegram не переносится: Telegram не сообщает о нём ботам.
- Из Telegram в Discord проходят файлы до 10 МБ, обратно до 50 МБ. Вместо файла большего размера придёт пометка.
- Анимированные стикеры Telegram приходят как эмодзи.
- Аватарки из Telegram не переносятся: ссылка на них содержит токен бота.
- Альбом из Telegram приходит отдельными сообщениями.
- Разметка Discord (`**жирный**`) в Telegram видна как обычный текст.
- Реакции, а также сообщения других ботов из Discord не переносятся.
- Сообщения, написанные в Discord при выключенном боте, не догружаются.

Предупредите участников, что их сообщения копируются в другую группу.
