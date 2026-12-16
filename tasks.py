tasks = []

def show_tasks():
    if not tasks:
        print("Список задач пуст.")
        return

    for number, task in enumerate(tasks, start=1):
        status = "✓" if task["done"] else " "
        print(f"{number}. [{status}] {task['title']}")

def add_task():
    title = input("Введите задачу: ").strip()

    if title:
        tasks.append({"title": title, "done": False})
        print("Задача добавлена.")
    else:
        print("Название задачи не может быть пустым.")

def complete_task():
    show_tasks()

    if not tasks:
        return

    try:
        number = int(input("Номер выполненной задачи: "))

        if 1 <= number <= len(tasks):
            tasks[number - 1]["done"] = True
            print("Задача отмечена выполненной.")
        else:
            print("Нет задачи с таким номером.")
    except ValueError:
        print("Введите номер цифрами.")

while True:
    print("\n1 — Показать задачи")
    print("2 — Добавить задачу")
    print("3 — Выполнить задачу")
    print("0 — Выйти")

    choice = input("Выберите действие: ").strip()

    if choice == "1":
        show_tasks()
    elif choice == "2":
        add_task()
    elif choice == "3":
        complete_task()
    elif choice == "0":
        print("Пока!")
        break
    else:
        print("Неизвестная команда.")