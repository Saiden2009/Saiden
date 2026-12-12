package com.saiden.druzhok.speech;

import com.saiden.druzhok.Druzhok;
import net.minecraft.util.math.random.Random;
import org.jetbrains.annotations.Nullable;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Реплики из мода «Мой Боря» (DoNila, используются с разрешения автора) и его MIT-аддона.
 * Формат файла:
 * <pre>
 * # заголовок
 * взгляд радость
 * голос спокойно
 * 1. Текст реплики [тебе] [взгляд грусть] [пауза 1] [условие]
 * </pre>
 * Теги «взгляд/голос/пауза» и повадки меняют подачу, все остальные — условия:
 * реплика годится, только если вызывающий код передал все её условия.
 * Плейсхолдеры {руда}, {где}, {вещь}, {кирка} подставляются из переменных; без значения реплика пропускается.
 */
public final class BoryaLines {
    private static final String ROOT = "/assets/druzhok/lines/";
    private static final Pattern TAG = Pattern.compile("\\[([^\\]]+)]");
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{([^}]+)}");
    private static final Pattern NUMBERED = Pattern.compile("^\\d+\\.\\s*(.*)$");
    private static final Pattern PAUSE = Pattern.compile("^пауза\\s+(\\d+(?:[.,]\\d+)?)$");
    private static final Pattern ENERGY = Pattern.compile("^энергия\\s+(\\d+)-(\\d+)$");
    /** Теги-повадки: влияют на анимацию, но не ограничивают выбор реплики. */
    private static final Set<String> MANNERS = Set.of("пятится", "не моргает", "храбрится", "прячется",
            "под кровать", "смотрит на вещи", "вена", "на рельсы", "моргнуть", "мурчит");

    /** Одна строка файла. */
    public record Entry(String text, @Nullable String emotion, @Nullable String voice, boolean toYou,
                        float pauseSeconds, Set<String> manners, Set<String> conditions,
                        int energyMin, int energyMax) {
    }

    /** Файл реплик целиком. */
    public record Group(String title, String emotion, String voice, List<Entry> entries) {
    }

    /** Готовая к показу реплика. */
    public record Picked(String text, String emotion, String voice, boolean toYou, Set<String> manners) {
    }

    private static final Map<String, Group> GROUPS = new HashMap<>();
    private static boolean loaded;

    private BoryaLines() {
    }

    public static synchronized void load() {
        if (loaded) return;
        loaded = true;
        List<String> names = readLines(ROOT + "index.txt");
        for (String name : names) {
            name = name.trim();
            if (name.isEmpty()) continue;
            Group group = parse(readLines(ROOT + name + ".md"));
            if (!group.entries().isEmpty()) GROUPS.put(name, group);
        }
        Druzhok.LOGGER.info("Druzhok: loaded {} line groups from «Мой Боря»", GROUPS.size());
    }

    public static boolean has(String group) {
        load();
        return GROUPS.containsKey(group);
    }

    public static Set<String> groups() {
        load();
        return Collections.unmodifiableSet(GROUPS.keySet());
    }

    /**
     * Выбирает случайную подходящую реплику.
     *
     * @param conditions условия, которые сейчас верны (например «неуверенный», «зомби», «в темноте»)
     * @param vars       значения плейсхолдеров (ключи без фигурных скобок)
     * @param energy     текущая «энергия» 0–20 или -1, если неизвестна
     */
    @Nullable
    public static Picked pick(String group, Random random, Set<String> conditions, Map<String, String> vars, int energy) {
        load();
        Group g = GROUPS.get(group);
        if (g == null) return null;
        List<Entry> fitting = new ArrayList<>();
        for (Entry e : g.entries()) {
            if (!conditions.containsAll(e.conditions())) continue;
            if (e.energyMin() >= 0 && (energy < 0 || energy < e.energyMin() || energy > e.energyMax())) continue;
            if (!placeholdersKnown(e.text(), vars)) continue;
            fitting.add(e);
        }
        if (fitting.isEmpty()) return null;
        Entry e = fitting.get(random.nextInt(fitting.size()));
        String text = fill(e.text(), vars);
        String emotion = e.emotion() != null ? e.emotion() : g.emotion();
        String voice = e.voice() != null ? e.voice() : g.voice();
        return new Picked(text, emotion, voice, e.toYou(), e.manners());
    }

    /** Случайная реплика из нескольких групп (сначала выбирается группа, где что-то подошло). */
    @Nullable
    public static Picked pickAny(List<String> groups, Random random, Set<String> conditions, Map<String, String> vars, int energy) {
        List<String> shuffled = new ArrayList<>(groups);
        for (int i = shuffled.size() - 1; i > 0; i--) {
            Collections.swap(shuffled, i, random.nextInt(i + 1));
        }
        for (String g : shuffled) {
            Picked p = pick(g, random, conditions, vars, energy);
            if (p != null) return p;
        }
        return null;
    }

    private static boolean placeholdersKnown(String text, Map<String, String> vars) {
        Matcher m = PLACEHOLDER.matcher(text);
        while (m.find()) {
            if (!vars.containsKey(m.group(1))) return false;
        }
        return true;
    }

    private static String fill(String text, Map<String, String> vars) {
        Matcher m = PLACEHOLDER.matcher(text);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            m.appendReplacement(sb, Matcher.quoteReplacement(vars.getOrDefault(m.group(1), "")));
        }
        m.appendTail(sb);
        String result = sb.toString().trim();
        // Плейсхолдер в начале фразы — с заглавной буквы.
        if (!result.isEmpty() && Character.isLowerCase(result.charAt(0)) && text.startsWith("{")) {
            result = Character.toUpperCase(result.charAt(0)) + result.substring(1);
        }
        return result;
    }

    static Group parse(List<String> raw) {
        String title = "";
        String emotion = "обычный";
        String voice = "спокойно";
        List<Entry> entries = new ArrayList<>();
        for (String line : raw) {
            line = line.replace("\r", "").trim();
            if (line.isEmpty()) continue;
            if (line.startsWith("# ")) {
                if (title.isEmpty()) title = line.substring(2).trim();
                continue;
            }
            if (line.startsWith("взгляд ")) {
                emotion = line.substring(7).trim();
                continue;
            }
            if (line.startsWith("голос ")) {
                voice = line.substring(6).trim();
                continue;
            }
            Matcher numbered = NUMBERED.matcher(line);
            if (!numbered.matches()) continue;
            Entry e = parseEntry(numbered.group(1));
            if (e != null) entries.add(e);
        }
        return new Group(title, emotion, voice, List.copyOf(entries));
    }

    @Nullable
    private static Entry parseEntry(String body) {
        String lineEmotion = null;
        String lineVoice = null;
        boolean toYou = false;
        float pause = 0;
        int energyMin = -1;
        int energyMax = -1;
        Set<String> manners = new LinkedHashSet<>();
        Set<String> conditions = new LinkedHashSet<>();
        Matcher m = TAG.matcher(body);
        while (m.find()) {
            String tag = m.group(1).trim().toLowerCase(java.util.Locale.ROOT);
            Matcher pm;
            if (tag.equals("тебе")) {
                toYou = true;
            } else if (tag.startsWith("взгляд ")) {
                lineEmotion = tag.substring(7).trim();
            } else if (tag.startsWith("голос ")) {
                lineVoice = tag.substring(6).trim();
            } else if ((pm = PAUSE.matcher(tag)).matches()) {
                pause = Float.parseFloat(pm.group(1).replace(',', '.'));
            } else if ((pm = ENERGY.matcher(tag)).matches()) {
                energyMin = Integer.parseInt(pm.group(1));
                energyMax = Integer.parseInt(pm.group(2));
            } else if (MANNERS.contains(tag)) {
                manners.add(tag);
            } else {
                conditions.add(tag);
            }
        }
        String text = TAG.matcher(body).replaceAll("").replaceAll("\\s{2,}", " ").trim();
        if (text.isEmpty()) return null;
        return new Entry(text, lineEmotion, lineVoice, toYou, pause, Set.copyOf(manners), Set.copyOf(conditions),
                energyMin, energyMax);
    }

    private static List<String> readLines(String path) {
        List<String> out = new ArrayList<>();
        try (InputStream in = BoryaLines.class.getResourceAsStream(path)) {
            if (in == null) return out;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) out.add(line);
            }
        } catch (IOException e) {
            Druzhok.LOGGER.warn("Druzhok: cannot read {}", path, e);
        }
        return out;
    }
}
