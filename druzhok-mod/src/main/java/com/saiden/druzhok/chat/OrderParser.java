package com.saiden.druzhok.chat;

import java.util.Locale;

/** Простое понимание речи без нейросети: ключевые слова на русском и английском. */
public final class OrderParser {
    private OrderParser() {
    }

    public static String normalize(String text) {
        return text.toLowerCase(Locale.ROOT).replace('ё', 'е');
    }

    private static boolean has(String text, String... words) {
        for (String w : words) {
            if (text.contains(w)) return true;
        }
        return false;
    }

    public static Order parse(String raw) {
        String t = normalize(raw);
        // порядок важен: «здесь наш дом» раньше, чем «домой»
        if (has(t, "наш дом", "здесь дом", "тут дом", "это дом", "дом здесь", "дом тут",
                "home here", "set home", "our home", "this is home")) return Order.SET_HOME;
        if (has(t, "домой", "иди дом", "go home", "head home")) return Order.HOME;
        if (has(t, "ко мне", "сюда", "come here", "come to me")) return Order.COME;
        if (has(t, "стой", "сиди", "жди", "сидеть", "стоять", "замри", "stay", "sit", "wait")) return Order.STAY;
        if (has(t, "охраня", "сторож", "на пост", "guard", "protect this")) return Order.GUARD;
        if (has(t, "копа", "копни", "копай", "шахт", "руд", "добыва", "mine", "dig", "ore")) return Order.MINE;
        if (has(t, "руби", "рубить", "дерев", "дров", "лесоруб", "chop", "wood", "tree", "lumber")) return Order.WOOD;
        if (has(t, "рыб", "удочк", "fish")) return Order.FISH;
        if (has(t, "урожай", "ферм", "грядк", "собери", "harvest", "farm", "crop")) return Order.FARM;
        if (has(t, "за мной", "следуй", "пошли", "пойдем", "идем", "follow", "let's go", "lets go")) return Order.FOLLOW;
        return null;
    }

    public static boolean isGreeting(String raw) {
        return has(normalize(raw), "привет", "здаров", "здравств", "хай", "добр", "hello", "hi ", "hey", "yo ");
    }

    public static boolean isHowAreYou(String raw) {
        return has(normalize(raw), "как дела", "как ты", "как жизнь", "how are you", "how's it going", "how are u");
    }

    public static boolean isThanks(String raw) {
        return has(normalize(raw), "спасиб", "благодар", "thank", "thx");
    }

    public static boolean isAboutLikes(String raw) {
        return has(normalize(raw), "любишь", "любим", "нравит", "вкусн", "like", "favorite", "favourite");
    }

    public static boolean isAboutHunger(String raw) {
        return has(normalize(raw), "голод", "есть хоч", "кушать", "покушать", "сыт", "hungry", "food");
    }
}
