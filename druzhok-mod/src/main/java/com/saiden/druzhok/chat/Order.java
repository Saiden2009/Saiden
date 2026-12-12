package com.saiden.druzhok.chat;

/** Приказ, понятый из речи игрока или из тега в ответе нейросети. */
public enum Order {
    FOLLOW("follow"), STAY("stay"), GUARD("guard"), MINE("mine"), WOOD("wood"), FARM("farm"), FISH("fish"),
    HOME("home"), SET_HOME("sethome"), COME("come");

    public final String tag;

    Order(String tag) {
        this.tag = tag;
    }

    public static Order byTag(String tag) {
        for (Order o : values()) {
            if (o.tag.equalsIgnoreCase(tag)) return o;
        }
        return null;
    }
}
