import { Bot, Keyboard } from "grammy";
import { randomUUID } from "node:crypto";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
const AIRTABLE_TOKEN = process.env.AIRTABLE_TOKEN;
const BASE_ID = process.env.AIRTABLE_BASE_ID || "app478Z0u5zfixYHh";
const TABLE_ID = process.env.AIRTABLE_REQUESTS_TABLE_ID || "tblea5y61sGJknEmz";
const ADMIN_ID = process.env.ADMIN_TELEGRAM_ID || process.env.ADMIN_ID;
const CHANNEL_URL = process.env.CHANNEL_URL || "https://t.me/GhazalehMotorStore";

if (!BOT_TOKEN) throw new Error("Missing TELEGRAM_BOT_TOKEN");
if (!AIRTABLE_TOKEN) throw new Error("Missing AIRTABLE_TOKEN");

const bot = new Bot(BOT_TOKEN);
const sessions = new Map();

const categories = [
  "موتورسیکلت کامل", "کلاه کاسکت", "دستکش", "کاپشن و لباس محافظ",
  "بوت و کفش", "قطعات یدکی", "قطعات مصرفی", "لوازم جانبی",
  "هدست و اینترکام", "سایر"
];
const uses = ["شهری", "جاده", "آفرود", "ترکیبی"];
const priorities = ["اقتصادی", "متعادل", "کیفیت بالاتر"];

const mainMenu = new Keyboard()
  .text("🛍 ثبت درخواست خرید").row()
  .text("🤝 همکاری فروشندگان").row()
  .text("📦 معرفی دسته‌بندی‌ها").text("📢 کانال فروشگاه").row()
  .text("☎️ ارتباط با مدیریت")
  .resized();

function categoryKeyboard() {
  const k = new Keyboard();
  for (let i = 0; i < categories.length; i += 2) {
    k.text(categories[i]);
    if (categories[i + 1]) k.text(categories[i + 1]);
    k.row();
  }
  return k.text("لغو").resized();
}
function choices(items) {
  const k = new Keyboard();
  for (const item of items) k.text(item).row();
  return k.text("لغو").resized();
}
function askKeyboard() {
  return new Keyboard().text("رد کردن").text("لغو").resized();
}

async function saveToAirtable(session, ctx) {
  const now = new Date().toISOString();
  const requestCode = "GM-" + Date.now().toString(36).toUpperCase();
  const fields = {
    fldKjZPzB1kQn5SLI: requestCode,
    fld7sH3RLGn8vvxAQ: session.name,
    fldSwCUaB2f8EyWvX: session.contact,
    fldDRCR5cftxUmPbn: [session.category],
    fldi5V64qZkjbpWXC: session.usage,
    fldiPEddSo7axzlF1: session.budget || "اعلام نشده",
    fldbd6tSFC046tPkX: session.size || "اعلام نشده",
    fldXs2JmUxtQvuJOE: session.brandModel || "اعلام نشده",
    fldbeTf7mmAclQzCn: session.priority || "متعادل",
    fldZKrPG8Mz16j28U: session.details || "—",
    fldV9XdBOUDMZkXZX: "جدید",
    fld5ElGxPl9ok3koE: now,
    fldX0bcn9u4nr3BZ0: session.motorcycle || "اعلام نشده",
    fldqNQK33HOAvaziy: session.city || "اعلام نشده",
    fldBek4gJ0g3NNI9A: "در صف بررسی انسانی",
    fldJBAKxDPY3jrc8V: randomUUID(),
    fldSBK8SdS0PiSdvD: "Telegram",
    fldzHym97aNqThFOo: String(ctx.from.id)
  };

  const response = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_ID}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${AIRTABLE_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ records: [{ fields }] })
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Airtable create failed:", response.status, JSON.stringify(body));
    throw new Error(`Airtable HTTP ${response.status}`);
  }
  return { requestCode, recordId: body.records?.[0]?.id };
}

async function notifyAdmin(session, ctx, requestCode) {
  if (!ADMIN_ID) return;
  const message = [
    "🆕 درخواست جدید غزاله موتور شاپ",
    `کد: ${requestCode}`,
    `نام: ${session.name}`,
    `تماس: ${session.contact}`,
    `دسته: ${session.category}`,
    `کاربری: ${session.usage}`,
    `بودجه: ${session.budget || "اعلام نشده"}`,
    `سایز: ${session.size || "اعلام نشده"}`,
    `برند/مدل: ${session.brandModel || "اعلام نشده"}`,
    `موتور: ${session.motorcycle || "اعلام نشده"}`,
    `شهر: ${session.city || "اعلام نشده"}`,
    `اولویت: ${session.priority || "متعادل"}`,
    `توضیحات: ${session.details || "—"}`,
    `Telegram ID: ${ctx.from.id}`
  ].join("\n");
  await bot.api.sendMessage(ADMIN_ID, message).catch(err => {
    console.error("Admin notification failed:", err.message);
  });
}

const steps = [
  { key: "name", prompt: "نام و نام خانوادگی‌ات را بنویس.", keyboard: null },
  { key: "contact", prompt: "شماره تماس را بفرست (یا از دکمه ارسال شماره استفاده کن).", keyboard: new Keyboard().requestContact("📱 ارسال شماره تماس").text("لغو").resized() },
  { key: "category", prompt: "چه کالا یا تجهیزی می‌خواهی؟", keyboard: categoryKeyboard() },
  { key: "usage", prompt: "نوع استفاده‌ات چیست؟", keyboard: choices(uses) },
  { key: "budget", prompt: "حدود بودجه‌ات را بنویس؛ اگر نمی‌خواهی، «رد کردن» را بزن.", keyboard: askKeyboard() },
  { key: "size", prompt: "سایز موردنیاز (در صورت نیاز) را بنویس؛ در غیر این صورت رد کن.", keyboard: askKeyboard() },
  { key: "brandModel", prompt: "برند یا مدل مدنظرت را بنویس؛ در غیر این صورت رد کن.", keyboard: askKeyboard() },
  { key: "motorcycle", prompt: "مدل و سال موتورت را بنویس؛ اگر مرتبط نیست رد کن.", keyboard: askKeyboard() },
  { key: "city", prompt: "شهرت را بنویس.", keyboard: null },
  { key: "priority", prompt: "اولویتت را انتخاب کن.", keyboard: choices(priorities) },
  { key: "details", prompt: "توضیحات تکمیلی (اختیاری)؛ یا رد کردن.", keyboard: askKeyboard() }
];

async function beginRequest(ctx) {
  sessions.set(ctx.from.id, { step: 0 });
  await ctx.reply(steps[0].prompt, { reply_markup: steps[0].keyboard || { remove_keyboard: true } });
}

async function advance(ctx, value) {
  const session = sessions.get(ctx.from.id);
  if (!session) return false;
  const step = steps[session.step];
  if (!step) return false;

  if (value === "لغو") {
    sessions.delete(ctx.from.id);
    await ctx.reply("درخواست لغو شد. هر زمان خواستی دوباره شروع کن.", { reply_markup: mainMenu });
    return true;
  }
  if (value === "رد کردن") {
    if (!["budget", "size", "brandModel", "motorcycle", "details"].includes(step.key)) {
      await ctx.reply("لطفاً یکی از گزینه‌های خواسته‌شده را وارد کن.", { reply_markup: step.keyboard || { remove_keyboard: true } });
      return true;
    }
    session[step.key] = "";
  } else {
    if (step.key === "category" && !categories.includes(value)) {
      await ctx.reply("لطفاً یک دسته از گزینه‌ها انتخاب کن.", { reply_markup: categoryKeyboard() });
      return true;
    }
    if (step.key === "usage" && !uses.includes(value)) {
      await ctx.reply("لطفاً نوع استفاده را از گزینه‌ها انتخاب کن.", { reply_markup: choices(uses) });
      return true;
    }
    if (step.key === "priority" && !priorities.includes(value)) {
      await ctx.reply("لطفاً یکی از اولویت‌ها را انتخاب کن.", { reply_markup: choices(priorities) });
      return true;
    }
    session[step.key] = value.trim();
  }

  session.step += 1;
  if (session.step >= steps.length) {
    await ctx.reply("در حال ثبت درخواستت هستم…", { reply_markup: { remove_keyboard: true } });
    try {
      const { requestCode } = await saveToAirtable(session, ctx);
      await notifyAdmin(session, ctx, requestCode);
      sessions.delete(ctx.from.id);
      await ctx.reply(
        `✅ درخواستت با موفقیت ثبت شد.\nکد پیگیری: ${requestCode}\n\nکارشناس غزاله موتور شاپ درخواستت را بررسی می‌کند و برای هماهنگی با تو تماس می‌گیرد.`,
        { reply_markup: mainMenu }
      );
    } catch (error) {
      console.error("Request submission error:", error);
      await ctx.reply("ثبت درخواست موقتاً با خطا روبه‌رو شد. اطلاعاتت در همین گفت‌وگو باقی مانده؛ لطفاً کمی بعد دوباره تلاش کن یا با مدیریت تماس بگیر.", { reply_markup: mainMenu });
      sessions.delete(ctx.from.id);
    }
    return true;
  }

  const next = steps[session.step];
  await ctx.reply(next.prompt, { reply_markup: next.keyboard || { remove_keyboard: true } });
  return true;
}

bot.command("start", async ctx => {
  sessions.delete(ctx.from.id);
  await ctx.reply(
    "به ربات غزاله موتور شاپ خوش آمدی 🏍\nبرای ثبت درخواست خرید یا همکاری، از منوی زیر استفاده کن.",
    { reply_markup: mainMenu }
  );
});
bot.command("cancel", async ctx => {
  sessions.delete(ctx.from.id);
  await ctx.reply("فرایند فعلی لغو شد.", { reply_markup: mainMenu });
});
bot.hears("🛍 ثبت درخواست خرید", beginRequest);
bot.hears("📦 معرفی دسته‌بندی‌ها", ctx => ctx.reply("موتورسیکلت کامل، کلاه کاسکت، دستکش، لباس محافظ، بوت و کفش، قطعات یدکی و مصرفی، لوازم جانبی، هدست و اینترکام و سایر تجهیزات.", { reply_markup: mainMenu }));
bot.hears("📢 کانال فروشگاه", ctx => ctx.reply(`کانال رسمی غزاله موتور شاپ:\n${CHANNEL_URL}`, { reply_markup: mainMenu }));
bot.hears("🤝 همکاری فروشندگان", ctx => ctx.reply("برای همکاری فروشندگان و معرفی محصولات، لطفاً نام فروشگاه، شهر، شماره تماس و لینک صفحه یا سایت خود را در یک پیام ارسال کن. این بخش در نسخه بعدی به فرم ثبت همکاری متصل می‌شود.", { reply_markup: mainMenu }));
bot.hears("☎️ ارتباط با مدیریت", ctx => ctx.reply("برای ارتباط با مدیریت، پیام خود را همین‌جا ارسال کن یا از کانال رسمی غزاله موتور شاپ اقدام کن.", { reply_markup: mainMenu }));

bot.on("message:contact", async ctx => {
  const session = sessions.get(ctx.from.id);
  if (!session || steps[session.step]?.key !== "contact") return;
  await advance(ctx, ctx.message.contact.phone_number);
});
bot.on("message:text", async ctx => {
  const text = ctx.message.text;
  if (text.startsWith("/")) return;
  if (sessions.has(ctx.from.id)) {
    await advance(ctx, text);
    return;
  }
  if (text === "لغو") {
    await ctx.reply("منوی اصلی:", { reply_markup: mainMenu });
    return;
  }
  await ctx.reply("از منوی اصلی یکی از خدمات را انتخاب کن.", { reply_markup: mainMenu });
});

bot.catch(err => console.error("Bot update error:", err));
console.log("Ghazaleh Motor Shop bot is starting with long polling…");
bot.start({
  onStart: info => console.log(`Bot @${info.username} is running`)
});
