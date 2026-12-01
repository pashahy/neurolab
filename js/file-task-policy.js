import { practiceTasks } from './lesson-model.js';

// Дополнительные задания остаются добровольными, в том числе с файлом.
export const requiredFile = t => t?.type === 'file' && t.level !== 'adv';
export const canSkipTask = t => !requiredFile(t);
export const uploadedFile = a => !!(a && typeof a.key === 'string' && a.key.trim() && !a.fileRejected);

export function missingFiles(lesson, answers = {}, variant) {
  return practiceTasks(lesson, variant).filter(t => requiredFile(t) && !uploadedFile(answers[t.id]));
}

// Только несданный черновик: старый пропуск файла снова становится открытым заданием.
// Загруженные файлы и остальные ответы не меняются.
export function reopenMissingFiles(draft, tasks) {
  const missing = tasks.filter(t => requiredFile(t) && !uploadedFile(draft.answers[t.id]));
  for (const t of missing) delete draft.locked[t.id];
  const first = tasks.findIndex(t => missing.includes(t));
  if (first >= 0 && (draft.stage === 'reflect' || draft.stage === 'finish' || draft.stage === 'task' && draft.index > first)) {
    draft.stage = 'task';
    draft.index = first;
  }
  return draft;
}

// Проверка понимания конкретного файла, а не автоматическое заключение об авторстве.
export function fileDefenseQuestions(a = {}) {
  const ext = String(a?.ext || String(a?.name || '').split('.').pop() || '').toLowerCase();
  if (['xlsx', 'xls', 'csv'].includes(ext)) return [
    'Преподаватель выбирает строку, формулу или итог. Покажите исходные данные и объясните, как получено это значение.',
    'Проверьте выбранный результат вручную на одной строке и сравните с файлом.',
    'Сначала предскажите результат, затем измените одно исходное значение и повторите расчёт. Для CSV покажите расчёт в программе, где готовили файл.',
  ];
  if (['py', 'ipynb'].includes(ext)) return [
    'Преподаватель выбирает фрагмент кода. Объясните, что он делает и как меняются значения переменных.',
    'Предскажите результат для нового небольшого входа, затем запустите код и сравните.',
    'Измените одно условие по просьбе преподавателя и проверьте работу на обычном и граничном примере.',
  ];
  return [
    'Преподаватель выбирает фрагмент файла. Объясните, как вы его получили, какие исходные данные и инструменты использовали.',
    'Покажите на конкретном примере, как проверили результат по условию задания.',
    'Измените небольшую часть по просьбе преподавателя и объясните, как это повлияет на результат. Если формат не редактируется, откройте исходник.',
  ];
}
