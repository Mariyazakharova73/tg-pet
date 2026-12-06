export function TodayWelcome({ count }: { count: number }) {
  return (
    <section className="welcome-card">
      <div className="welcome-copy">
        <h2>Главное на сегодня</h2>
        <p>{count === 0 ? "Ближайших дел и приёмов на сегодня нет." : `Дела к выполнению и приёмы на сегодня: ${count}`}</p>
      </div>
      <div className="sun-shape">☼</div>
    </section>
  );
}
