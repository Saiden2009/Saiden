package com.saiden.druzhok.chat;

import com.saiden.druzhok.Druzhok;
import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.speech.Topic;
import net.fabricmc.fabric.api.message.v1.ServerMessageEvents;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Разговор с Дружком в обычном чате. Обратись по имени («Дружок, руби деревья»),
 * и следующие 30 секунд он слушает тебя и без имени.
 */
public final class ChatHandler {
    private static final int CONVERSATION_TICKS = 600;
    private static final double SEARCH_RANGE = 48.0;
    private static final Pattern TAG = Pattern.compile("\\[([a-zA-Z]+)]");

    private static final Map<UUID, Integer> lastTalk = new ConcurrentHashMap<>();
    private static final Map<UUID, Deque<AiClient.Message>> history = new ConcurrentHashMap<>();
    private static final Set<UUID> inFlight = ConcurrentHashMap.newKeySet();
    private static final Set<UUID> warned = new HashSet<>();

    private ChatHandler() {
    }

    public static void register() {
        ServerMessageEvents.CHAT_MESSAGE.register((message, sender, params) ->
                onChat(sender, message.getSignedContent(), false));
    }

    /** @return true, если кто-то из друзей игрока ответил */
    public static boolean onChat(ServerPlayerEntity player, String text, boolean explicit) {
        if (text == null || text.isBlank()) return false;
        CompanionEntity companion = findAddressee(player, text, explicit);
        if (companion == null) return false;
        lastTalk.put(player.getUuid(), player.getServer().getTicks());
        respond(companion, player, text);
        return true;
    }

    private static CompanionEntity findAddressee(ServerPlayerEntity player, String text, boolean explicit) {
        List<CompanionEntity> mine = new ArrayList<>(player.getServerWorld().getEntitiesByClass(CompanionEntity.class,
                player.getBoundingBox().expand(SEARCH_RANGE), c -> c.isAlive() && c.isOwner(player)));
        if (mine.isEmpty()) return null;
        mine.sort(Comparator.comparingDouble(c -> c.squaredDistanceTo(player)));
        String normalized = OrderParser.normalize(text);
        for (CompanionEntity c : mine) {
            if (c.customNameMatches(normalized)) return c;
        }
        CompanionEntity nearest = mine.get(0);
        if (explicit || normalized.contains("друж") || normalized.contains("druzh")) return nearest;
        Integer last = lastTalk.get(player.getUuid());
        if (last != null && player.getServer().getTicks() - last < CONVERSATION_TICKS
                && nearest.squaredDistanceTo(player) < 16 * 16) {
            return nearest;
        }
        return null;
    }

    private static void respond(CompanionEntity companion, ServerPlayerEntity player, String text) {
        AiConfig cfg = AiConfig.get();
        if (cfg.isReady() && !inFlight.contains(companion.getUuid())) {
            respondAi(cfg, companion, player, text);
        } else {
            respondOffline(companion, player, text);
        }
    }

    // ---------------------------------------------------------------- без нейросети

    public static void respondOffline(CompanionEntity c, ServerPlayerEntity player, String text) {
        Order order = OrderParser.parse(text);
        if (order != null) {
            c.executeOrder(order, player, true);
        } else if (OrderParser.isHowAreYou(text) || OrderParser.isAboutHunger(text)) {
            if (c.getHealth() < c.getMaxHealth() * 0.5f) {
                c.say(Topic.CHAT_MOOD_HURT, true);
            } else if (c.getHunger() <= 8) {
                c.say(Topic.CHAT_MOOD_HUNGRY, true);
            } else {
                c.say(Topic.CHAT_MOOD_GOOD, true);
            }
        } else if (OrderParser.isThanks(text)) {
            c.say(Topic.CHAT_THANKS, true);
        } else if (OrderParser.isAboutLikes(text)) {
            if (c.isFavoriteKnown()) {
                c.say(Topic.CHAT_LIKE, true, c.getFavoriteFood().getName());
            } else {
                c.say(Topic.CHAT_LIKE_SECRET, true);
            }
        } else if (OrderParser.isGreeting(text)) {
            c.say(Topic.CHAT_HELLO, true);
        } else {
            c.say(Topic.CHAT_UNKNOWN, true);
        }
    }

    // ---------------------------------------------------------------- нейросеть

    private static String systemPrompt(CompanionEntity c, ServerPlayerEntity player) {
        return "Ты — " + c.getDisplayName().getString() + ", живой друг-компаньон игрока "
                + player.getName().getString() + " в Minecraft. Характер: весёлый, заботливый, немного озорной, "
                + "храбрый в бою. Ты персонаж игры, а не ИИ-ассистент: никогда не упоминай нейросети и модели. "
                + "Отвечай на языке игрока, коротко (1–2 предложения), без эмодзи, без markdown и без кавычек.\n"
                + "Твоё состояние сейчас:\n" + c.describeForAi() + "\n"
                + "Если игрок просит тебя что-то сделать, в самом конце ответа добавь ровно один тег действия: "
                + "[follow] — идти за игроком, [stay] — сидеть и ждать, [guard] — охранять это место, "
                + "[mine] — копать руду, [wood] — рубить деревья, [farm] — собирать урожай и ухаживать за животными, [fish] — рыбачить, "
                + "[home] — идти домой, [sethome] — запомнить это место как дом, [come] — прибежать к игроку. "
                + "Если просьбы нет — тег не ставь. Не обещай действий, которых нет в списке.";
    }

    private static void respondAi(AiConfig cfg, CompanionEntity c, ServerPlayerEntity player, String text) {
        UUID id = c.getUuid();
        Deque<AiClient.Message> past = history.computeIfAbsent(id, k -> new ArrayDeque<>());
        List<AiClient.Message> messages = new ArrayList<>();
        messages.add(new AiClient.Message("system", systemPrompt(c, player)));
        synchronized (past) {
            messages.addAll(past);
        }
        messages.add(new AiClient.Message("user", text));

        inFlight.add(id);
        MinecraftServer server = player.getServer();
        AiClient.chat(cfg, messages).whenComplete((reply, error) -> server.execute(() -> {
            inFlight.remove(id);
            if (c.isRemoved() || !c.isAlive()) return;
            if (error != null) {
                warnOnce(player, error);
                respondOffline(c, player, text);
                return;
            }
            handleAiReply(cfg, c, player, text, reply, past);
        }));
    }

    private static void handleAiReply(AiConfig cfg, CompanionEntity c, ServerPlayerEntity player, String userText,
                                      String reply, Deque<AiClient.Message> past) {
        Order order = null;
        Matcher m = TAG.matcher(reply);
        while (m.find() && order == null) {
            order = Order.byTag(m.group(1));
        }
        String clean = TAG.matcher(reply).replaceAll("").replaceAll("\\s+", " ").trim();
        String name = c.getDisplayName().getString();
        if (clean.startsWith(name + ":")) clean = clean.substring(name.length() + 1).trim();
        if (clean.length() > 260) clean = clean.substring(0, 257) + "...";

        if (!clean.isEmpty()) {
            c.sayText(Text.literal(clean), true);
        }
        if (order != null) {
            c.executeOrder(order, player, clean.isEmpty());
        } else if (clean.isEmpty()) {
            respondOffline(c, player, userText);
            return;
        }
        synchronized (past) {
            past.addLast(new AiClient.Message("user", userText));
            past.addLast(new AiClient.Message("assistant", reply));
            while (past.size() > Math.max(2, cfg.historyTurns * 2)) past.removeFirst();
        }
    }

    private static void warnOnce(ServerPlayerEntity player, Throwable error) {
        Throwable cause = error.getCause() != null ? error.getCause() : error;
        Druzhok.LOGGER.warn("Нейросеть Дружка недоступна: {}", cause.toString());
        if (warned.add(player.getUuid())) {
            player.sendMessage(Text.translatable("message.druzhok.ai_error", cause.getMessage() == null
                    ? cause.getClass().getSimpleName() : cause.getMessage()).formatted(Formatting.GRAY), false);
        }
    }

    public static void forget(UUID companionId) {
        history.remove(companionId);
    }
}
