// Связь с ботом на этом компьютере. say(текст) показывает ошибку.
let settings;

async function ask(path, body, say) {
  if (!settings) {
    try {
      settings = await (await fetch(chrome.runtime.getURL("key.json"))).json();
    } catch {
      say("Нет ключа. Запустите бота и обновите расширение на странице расширений.");
      return null;
    }
  }
  let response;
  try {
    response = await fetch(`http://127.0.0.1:${settings.port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Landbot-Key": settings.key },
      body: JSON.stringify(body),
    });
  } catch (error) {
    say(`Бот не отвечает (${error.message}). Проверьте, что он запущен на этом компьютере, и повторите.`);
    return null;
  }
  if (response.status === 401) {
    settings = undefined;
    say("Ключ не подошёл. Обновите расширение на странице расширений.");
    return null;
  }
  const reply = await response.json().catch(() => null);
  if (!reply) say(`Бот не принял запрос (код ${response.status}).`);
  return reply;
}
