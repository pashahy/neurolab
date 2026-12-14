// Календарное окно в МСК, одинаковое с submissionQuotaPaused_ в Code.gs.
// Новый модуль: именованные импорты не зависят от старых файлов в кэше браузера.
export function submissionQuotaPaused(now = Date.now()) {
  return now >= Date.parse('2026-12-14T00:00:00+03:00') && now < Date.parse('2026-12-16T00:00:00+03:00');
}

export function homeworkQuota(max, preview = false, now = Date.now()) {
  return !preview && submissionQuotaPaused(now) ? Infinity : max;
}

export function homeworkAttemptLabel(attempt, preview = false, now = Date.now()) {
  return !preview && submissionQuotaPaused(now)
    ? `Попытка ${attempt} · лимит снят до 16 декабря, 00:00 МСК`
    : `Попытка ${attempt} из 3`;
}
