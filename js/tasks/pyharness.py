"""Запуск кода студента и тестов. Общий для браузера (Pyodide) и валидатора (CPython)."""
import hashlib
import io
import json
import reprlib
import sys
import traceback


class CappedStringIO(io.StringIO):
    """StringIO that caps output at 20000 chars and appends truncation message."""
    def __init__(self):
        super().__init__()
        self.capped = False

    def write(self, s):
        if self.capped:
            return len(s)
        val = self.getvalue()
        if len(val) + len(s) > 20000:
            chars_left = 20000 - len(val)
            if chars_left > 0:
                super().write(s[:chars_left])
            super().write('\n…(вывод обрезан)')
            self.capped = True
            return len(s)
        return super().write(s)


def _nlc(v):
    """Каноническое значение для __nlh__: bool -> int, целое float -> int, кортеж -> {"t": [...]} (см. tools/seal-py.js)."""
    if v is None or isinstance(v, str):
        return v
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, int):
        return v
    if isinstance(v, float):
        try:
            if v == int(v):
                return int(v)
        except (ValueError, OverflowError):
            pass
        return {'f': repr(v)}
    if isinstance(v, list):
        return [_nlc(x) for x in v]
    if isinstance(v, tuple):
        return {'t': [_nlc(x) for x in v]}
    return {'o': type(v).__name__}


def __nlh__(v):
    """Хэш ожидаемого значения: первые 16 hex sha256 от JSON-записи (эталон в тесте не хранится открыто)."""
    s = json.dumps(_nlc(v), ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(s.encode('utf-8', 'surrogatepass')).hexdigest()[:16]


def format_error(e, is_test_error=False):
    if isinstance(e, SyntaxError):
        loc = ''
        if e.lineno is not None:
            loc = f' (строка {e.lineno}{", тест" if is_test_error else ""})'
        msg = e.msg
        return f'SyntaxError{loc}: {msg}' if msg else f'SyntaxError{loc}'
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename in ('<код>', '<тест>')]
    loc = ''
    if frames:
        last = frames[-1]
        loc = f' (строка {last.lineno}{", тест" if last.filename == "<тест>" else ""})'
    msg = str(e)
    return f'{type(e).__name__}{loc}: {msg}' if msg else f'{type(e).__name__}{loc}'


def learning_detail(e, code, actual=None, student_output=''):
    """Explain the student's code/result, never print the hidden test or its expected value."""
    hints = {
        'NameError': 'Имя не найдено. Проверь написание переменных и имя функции из условия: её нужно определить до вызова.',
        'UnboundLocalError': 'Переменная используется раньше, чем получила значение. Проверь все ветви if и начальное значение перед циклом.',
        'TypeError': 'Операции получили неподходящие типы или число аргументов. Проверь преобразования int/float и возвращаемое значение: print выводит текст, а return возвращает результат.',
        'ValueError': 'Значение не подходит для операции. Проверь формат входных данных, разделители и преобразование текста в число.',
        'IndexError': 'Индекс вышел за границы. Индексы начинаются с нуля; у списка длины n последний индекс — n - 1. Проверь также пустой список.',
        'KeyError': 'В словаре нет запрошенного ключа. Проверь его написание и наличие перед обращением.',
        'ZeroDivisionError': 'Знаменатель оказался равен нулю. Проверь пустые наборы данных и добавь обработку этого случая.',
        'EOFError': 'Программа запросила больше строк ввода, чем дано в тесте. Сверь число input() и способ чтения списка чисел.',
        'AttributeError': 'У объекта нет такого метода или атрибута. Проверь имя метода и тип объекта, для которого он вызывается.',
        'RecursionError': 'Вызовы функции не завершаются вовремя. Проверь условие остановки рекурсии и уменьшение задачи на каждом шаге.',
        'IndentationError': 'Проверь отступы: тело if, цикла и функции сдвигается вправо, строки одного блока имеют одинаковый отступ.',
        'TabError': 'В отступах смешаны табуляции и пробелы. Используй одинаковые отступы во всём блоке.',
        'SyntaxError': 'Проверь отмеченную строку и строку перед ней: двоеточие, кавычки, скобки и знаки операций.',
        'ModuleNotFoundError': 'Модуль не найден. Проверь его имя и подключение нужного пакета в задании или песочнице.',
    }
    detail = []
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == '<код>']
    line = e.lineno if isinstance(e, SyntaxError) and e.filename == '<код>' else (frames[-1].lineno if frames else None)
    source = code.splitlines()
    if line and 0 < line <= len(source):
        detail.append(f'Твой код, строка {line}: {source[line - 1][:240]}')
    if isinstance(e, AssertionError):
        if actual:
            try:
                value = reprlib.repr(actual[0])
                detail.append('Получен результат: ' + value[:240] + ('…' if len(value) > 240 else ''))
            except BaseException:
                pass
        if student_output:
            detail.append('Вывод твоей программы: ' + repr(student_output[:240]))
        detail.append('Результат не прошёл условие проверки. Сверь тип, порядок элементов и граничные случаи. Если функция должна вернуть значение, используй return, а не только print.')
    else:
        hint = hints.get(type(e).__name__)
        if hint:
            detail.append(hint)
    return '\n'.join(detail)


def run_one(code, stdin_lines, test):
    lines = list(stdin_lines or [])
    out = CappedStringIO()

    def fake_input(prompt=''):
        out.write(str(prompt))
        if not lines:
            raise EOFError('ввод закончился: программа ждёт больше данных, чем задано')
        return str(lines.pop(0))

    ns = {'__name__': '__main__', 'input': fake_input}
    old = sys.stdout
    sys.stdout = out
    ok, err = True, None
    last_value = []
    student_output = ''

    def diagnostic_hash(value):
        last_value[:] = [value]
        return __nlh__(value)
    try:
        exec(compile(code, '<код>', 'exec'), ns)
        student_output = out.getvalue()
        if test:
            ns['__out__'] = out.getvalue()
            ns['__nlh__'] = diagnostic_hash
            try:
                exec(compile(test, '<тест>', 'exec'), ns)
            except SyntaxError as e:
                ok, err = False, format_error(e, is_test_error=True)
            except BaseException as e:
                ok, err = False, format_error(e, is_test_error=True)
                if isinstance(e, AssertionError) and not str(e) and '__nlh__' in test:
                    err += ': вывод не совпал с ожидаемым'
                detail = learning_detail(e, code, last_value, student_output)
                if detail:
                    err += '\n' + detail
    except SyntaxError as e:
        ok, err = False, format_error(e, is_test_error=False)
        err += '\n' + learning_detail(e, code)
    except BaseException as e:  # ловим и SystemExit: студент может вызвать exit()
        ok, err = False, format_error(e, is_test_error=False)
        detail = learning_detail(e, code)
        if detail:
            err += '\n' + detail
    finally:
        sys.stdout = old
    return {'ok': ok, 'error': err, 'output': out.getvalue()}


def run_all(data):
    return [run_one(data['code'], r.get('stdin'), r.get('test')) for r in data['runs']]


def run_all_json(s):
    return json.dumps(run_all(json.loads(s)), ensure_ascii=False)


if __name__ == '__main__' and sys.platform != 'emscripten':
    payload = sys.stdin.buffer.read().decode('utf-8')
    sys.stdout.buffer.write(run_all_json(payload).encode('utf-8'))
