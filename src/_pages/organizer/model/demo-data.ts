import type { Appointment } from "@/entities/appointment";
import type { ShoppingItem } from "@/entities/shopping-item";
import type { Task } from "@/entities/task";
import { localDate } from "@/shared/lib/local-date";
import { demoFamily } from "./family";

const initialItems: ShoppingItem[] = [
  { id: 1, title: "Молоко 2,5%", meta: "Продукты", done: false },
  { id: 2, title: "Бананы", meta: "Продукты", done: false },
  { id: 3, title: "Корм для кота", meta: "Зоотовары", done: true },
  { id: 4, title: "Стиральный порошок", meta: "Для дома", done: false },
];

export function createDemoData() {
  const today = localDate();
  const tomorrow = localDate(1);
  const tasks: Task[] = [
    { id: 1, title: "Оплатить детский сад", owner: "Вы", date: today, tone: "mint", done: false, visibility: "family", priority: "normal" },
    { id: 2, title: "Забрать заказ из пункта выдачи", owner: "Алексей", date: today, tone: "peach", done: false, visibility: "family", priority: "normal" },
    { id: 3, title: "Позвонить в страховую", owner: "Вы", date: tomorrow, tone: "lavender", done: false, visibility: "personal", priority: "normal" },
  ];
  const appointments: Appointment[] = [
    {
      id: 1,
      person: "Маша",
      title: "Детский стоматолог",
      date: today,
      time: "16:30",
      place: "Клиника «Улыбка»",
      companion: "Катя",
      status: "planned",
      visibility: "family",
      color: "coral",
    },
    {
      id: 2,
      person: "Катя",
      title: "Терапевт",
      date: tomorrow,
      time: "10:00",
      place: "Городская поликлиника №4",
      companion: "",
      status: "planned",
      visibility: "personal",
      color: "blue",
    },
  ];
  return { family: demoFamily, items: initialItems, tasks, appointments, series: [] };
}
