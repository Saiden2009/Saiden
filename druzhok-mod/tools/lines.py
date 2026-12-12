# Источник реплик Дружка: генерирует Topic.java и строки в ru_ru/en_us.
import json, sys
root = sys.argv[1]
T = {
 "greet": (["Привет! Теперь мы друзья. Я с тобой!", "Ура, у меня есть друг! Куда пойдём?", "Буду рядом, что бы ни случилось.", "О, привет! Давно мечтал о напарнике."],
           ["Hi! We're friends now. I'm with you!", "Yay, I have a friend! Where to?", "I'll stick with you, no matter what.", "Oh, hi! I've always wanted a partner."]),
 "hello": (["Ты вернулся! Я скучал.", "О! А я тебя ждал.", "Наконец-то! Без тебя скучно.", "С возвращением, напарник!"],
           ["You're back! I missed you.", "Oh! I was waiting for you.", "Finally! It's boring without you.", "Welcome back, partner!"]),
 "hungry": (["Слушай, я бы перекусил...", "Живот урчит. Есть что-нибудь вкусное?", "Покормишь? Я всё отработаю!", "Кажется, пора обедать.", "Мечтаю о такой штуке, как %s..."],
            ["Hey, I could use a snack...", "My tummy is rumbling. Got anything tasty?", "Feed me? I'll work it off!", "I think it's lunchtime.", "Dreaming about %s..."]),
 "starving": (["Я совсем без сил... Дай поесть, пожалуйста.", "Не могу работать на пустой желудок.", "Еды... хоть корочку...", "Голодный друг — грустный друг."],
              ["I'm out of strength... Some food, please.", "I can't work on an empty stomach.", "Food... even a crust...", "A hungry friend is a sad friend."]),
 "eat": (["Ням! %s из рюкзака — то что надо.", "Перекусил: %s. Сил прибавилось!", "Мм, %s. Спасибо запасам!"],
         ["Yum! %s from the backpack hits the spot.", "Had a snack: %s. Feeling stronger!", "Mmm, %s. Thank goodness for supplies!"]),
 "fed": (["Спасибо! Вкусно.", "Ням-ням!", "Вот это я понимаю — забота.", "Сытый и счастливый!"],
         ["Thanks! Tasty.", "Nom nom!", "Now that's what I call care.", "Full and happy!"]),
 "gift_love": (["%s?! Это же моё любимое! Спасибо-спасибо!", "Ты помнишь, что я обожаю %s! Лучший друг!", "Ааа, %s! Сейчас лопну от счастья!"],
               ["%s?! That's my favorite! Thank you, thank you!", "You remembered I adore %s! Best friend ever!", "Aaah, %s! I'm bursting with joy!"]),
 "gift_dislike": (["Эм... %s. Ну, спасибо, конечно...", "%s? Я такое не очень люблю, если честно.", "Съем, раз ты дал. Но %s — это не моё."],
                  ["Um... %s. Well, thanks, I guess...", "%s? Honestly, not my favorite.", "I'll eat it since you gave it. But %s isn't my thing."]),
 "gift_thanks": (["Ого, спасибо! Буду беречь.", "Это мне? Вот это подарок!", "Ты лучший! Спасибо!"],
                 ["Wow, thanks! I'll treasure it.", "For me? What a gift!", "You're the best! Thank you!"]),
 "hurt_by_owner": (["Ай! За что?", "Эй, больно же!", "Я что-то не так сделал?", "Ну вот, обидел..."],
                   ["Ow! What was that for?", "Hey, that hurts!", "Did I do something wrong?", "Aw, that wasn't nice..."]),
 "low_health": (["Мне плохо... Надо подлечиться.", "Я ранен, прикрой меня!", "Ещё чуть-чуть, и я не выдержу..."],
                ["I feel bad... I need healing.", "I'm hurt, cover me!", "A little more and I won't make it..."]),
 "level_up": (["Я чувствую, мы стали ближе! Уровень %s!", "Ура! Наша дружба крепнет — уровень %s!", "Уровень %s! Теперь я умею больше!"],
              ["I feel we've grown closer! Level %s!", "Hooray! Our friendship grows — level %s!", "Level %s! Now I can do more!"]),
 "fight_start": (["В бой!", "Вижу его! Атакую!", "Не бойся, я прикрою!", "Ну держись, чудище!", "Защищаю напарника!"],
                 ["To battle!", "I see it! Attacking!", "Don't worry, I've got you!", "Brace yourself, monster!", "Protecting my partner!"]),
 "kill": (["Готов!", "Одним меньше.", "Ха! Видел, как я его?", "Путь свободен."],
          ["Got it!", "One less.", "Ha! Did you see that?", "The way is clear."]),
 "ore_found": (["Смотри, там %s!", "Ого, %s! Сейчас добуду.", "Вижу: %s! Это нам пригодится."],
               ["Look, there's %s!", "Whoa, %s! Mining it now.", "I see %s! That'll come in handy."]),
 "night": (["Темнеет. Монстры скоро вылезут.", "Ночь... Держись поближе ко мне.", "Звёзды вышли. Красиво, но опасно.", "Может, пора домой?"],
           ["It's getting dark. Monsters will be out soon.", "Night... Stay close to me.", "The stars are out. Pretty, but dangerous.", "Maybe it's time to go home?"]),
 "morning": (["Доброе утро! Новый день — новые приключения.", "Солнышко! Ночь пережили.", "Утро! Чем займёмся?"],
             ["Good morning! New day, new adventures.", "Sunshine! We survived the night.", "Morning! What shall we do?"]),
 "rain": (["Дождик начался. Брр, мокро.", "Опять дождь... Ну ничего, не сахарный.", "Слышишь, как капли стучат?"],
          ["It's starting to rain. Brr, wet.", "Rain again... Oh well, I won't melt.", "Hear the drops tapping?"]),
 "sleep": (["Спокойной ночи...", "Я посплю рядом, ладно?", "Хр-р... Ой, то есть спокойной ночи!"],
           ["Good night...", "I'll sleep nearby, okay?", "Zzz... Oh, I mean, good night!"]),
 "home_set": (["Значит, здесь наш дом! Мне нравится.", "Запомнил! Это наш дом.", "Дом, милый дом!"],
              ["So this is our home! I like it.", "Got it! This is our home.", "Home, sweet home!"]),
 "home_go": (["Иду домой!", "Пойду проверю, всё ли дома в порядке.", "Домой так домой."],
             ["Heading home!", "I'll go check that everything's fine at home.", "Home it is."]),
 "respawn": (["Я вернулся! Это было... неприятно.", "Фух, снова с тобой. Больше так не буду!", "Я жив! Пойдём заберём мои вещи?"],
             ["I'm back! That was... unpleasant.", "Phew, with you again. Won't do that again!", "I'm alive! Shall we go get my stuff?"]),
 "idle": (["Хорошо, что мы вместе.", "Интересно, что там за горизонтом?", "Может, построим что-нибудь?", "Я тут подумал... а давай найдём алмазы!", "Люблю наши прогулки.", "Смотри, какой вид!"],
          ["It's nice that we're together.", "I wonder what's beyond the horizon?", "Maybe we could build something?", "I was thinking... let's find diamonds!", "I love our walks.", "Look at that view!"]),
 "share_food": (["Ты голодный? Держи: %s!", "У меня есть %s, бери, тебе нужнее.", "Не забывай есть! Вот, %s."],
                ["Hungry? Here: %s!", "I've got %s, take it, you need it more.", "Don't forget to eat! Here, %s."]),
 "armor_new": (["Новая броня! Теперь мне не страшно.", "Как я выгляжу? По-моему, круто!", "Спасибо! В этом я непобедим."],
               ["New armor! Now I'm not scared.", "How do I look? Pretty cool, I think!", "Thanks! I'm invincible in this."]),
 "creeper_warn": (["Крипер! Осторожно!", "Шипит! Прячься за мной!", "Ложись! Сейчас рванёт!"],
                  ["Creeper! Watch out!", "It's hissing! Get behind me!", "Duck! It's gonna blow!"]),
 "owner_low_health": (["Ты ранен! Держись!", "Осторожнее, у тебя мало здоровья!", "Отойди, я прикрою!"],
                      ["You're hurt! Hang in there!", "Careful, your health is low!", "Back off, I'll cover you!"]),
 "order_follow": (["Иду за тобой!", "Веди, я рядом!", "Пошли!"],
                  ["Following you!", "Lead the way, I'm right here!", "Let's go!"]),
 "order_stay": (["Жду здесь.", "Сижу, никуда не ухожу.", "Хорошо, подожду."],
                ["Waiting here.", "Sitting tight, not going anywhere.", "Okay, I'll wait."]),
 "order_guard": (["Это место под моей защитой!", "Встал на пост!", "Никто не пройдёт!"],
                 ["This place is under my protection!", "On guard duty!", "None shall pass!"]),
 "order_work": (["Принимаюсь за работу: %s!", "Работа — моё второе имя. %s!", "Ладно, займусь: %s."],
                ["Getting to work: %s!", "Work is my middle name. %s!", "Alright, on it: %s."]),
 "order_locked": (["Я ещё не умею этого. Нужен %s уровень дружбы.", "Пока не получится... Подружимся покрепче — до %s уровня!"],
                  ["I can't do that yet. Need friendship level %s.", "Not yet... Let's become better friends — level %s!"]),
 "order_no_home": (["А где наш дом? Скажи «здесь наш дом» или используй /druzhok home set."],
                   ["Where's our home? Say \"this is our home\" or use /druzhok home set."]),
 "chat_hello": (["Привет-привет!", "Здорово! Как ты?", "Приветик!", "О, привет!"],
                ["Hi there!", "Hey! How are you?", "Hiya!", "Oh, hello!"]),
 "chat_mood_good": (["Отлично! Сыт, здоров, рядом с тобой.", "Всё супер!", "Лучше всех!"],
                    ["Great! Fed, healthy and next to you.", "Everything's awesome!", "Never better!"]),
 "chat_mood_hungry": (["Неплохо, только есть хочется...", "Было бы лучше, если бы ты меня покормил."],
                      ["Not bad, just a bit hungry...", "It would be better if you fed me."]),
 "chat_mood_hurt": (["Бывало и лучше... Я ранен.", "Побаливает, но держусь."],
                    ["Been better... I'm hurt.", "It hurts a bit, but I'm holding on."]),
 "chat_thanks": (["Всегда пожалуйста!", "Для тебя — что угодно!", "Обращайся!"],
                 ["You're always welcome!", "Anything for you!", "Anytime!"]),
 "chat_like": (["Я обожаю: %s! Намёк понял?", "Больше всего на свете люблю такую штуку: %s."],
               ["I adore %s! Get the hint?", "What I love most in the world: %s."]),
 "chat_like_secret": (["Угадай сам! Покорми меня чем-нибудь — увидишь.", "Это секрет! Но вкусненькое я люблю."],
                      ["Guess! Feed me something and you'll see.", "It's a secret! But I do love treats."]),
 "chat_unknown": (["Хм, не совсем понял...", "Это ты мне? Скажи попроще.", "Я пока не понимаю таких слов.", "Ага... Наверное.", "Интересно! Расскажи ещё."],
                  ["Hmm, I didn't quite get that...", "Talking to me? Say it simpler.", "I don't know those words yet.", "Uh-huh... Probably.", "Interesting! Tell me more."]),
}
def camel(k): return "".join(p.upper() if False else p for p in k)
enum = []
for k, (ru, en) in T.items():
    assert len(ru) == len(en), k
    enum.append(f'    {k.upper()}("{k}", {len(ru)})')
java = '''package com.saiden.druzhok.speech;

import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.math.random.Random;

/** Темы реплик Дружка. Файл сгенерирован скриптом реплик — число вариантов совпадает с lang-файлами. */
public enum Topic {
''' + ",\n".join(enum) + ''';

    public final String key;
    public final int variants;

    Topic(String key, int variants) {
        this.key = key;
        this.variants = variants;
    }

    public MutableText line(Random random, Object... args) {
        int index = 1 + random.nextInt(variants);
        return Text.translatable("line.druzhok." + key + "." + index, args);
    }
}
'''
open(f"{root}/src/main/java/com/saiden/druzhok/speech/Topic.java", "w").write(java)
for lang, idx in (("ru_ru", 0), ("en_us", 1)):
    p = f"{root}/src/main/resources/assets/druzhok/lang/{lang}.json"
    d = json.load(open(p))
    d = {k: v for k, v in d.items() if not k.startswith("line.druzhok.")}
    for k, pair in T.items():
        for i, s in enumerate(pair[idx], 1):
            d[f"line.druzhok.{k}.{i}"] = s
    json.dump(d, open(p, "w"), ensure_ascii=False, indent=2); open(p, "a").write("\n")
print(len(T), "topics")
