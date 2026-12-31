import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/hooks/use-language";

export type TaskItem = {
  id: string;
  label: string;
  count: number;
  to: string;
  icon: string;
  tone: string;
};

export function TodaysTasksCard({
  tasks,
  t,
}: {
  tasks: TaskItem[];
  t: ReturnType<typeof useLanguage>["t"];
}) {
  const pending = tasks.filter((task) => task.count > 0);
  return (
    <article className="flex flex-col gap-3 apple-card rounded-3xl p-5">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-headline text-[15px] font-bold text-on-surface">
            {t.dashboard.todayTasks}
          </h2>
          <p className="text-[11px] text-on-surface-variant">{t.dashboard.todayTasksSub}</p>
        </div>
        <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-surface-container-low px-1.5 text-[11px] font-bold text-on-surface tabular-nums">
          {pending.length}
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-2xl bg-success-container/40 px-4 py-4">
          <p className="font-headline text-label-md text-on-success-container">
            {t.dashboard.allCaughtUp}
          </p>
          <p className="mt-1 font-body text-body-sm text-on-success-container/80">
            {t.dashboard.allCaughtUpDesc}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {pending.map((task) => (
            <li key={task.id}>
              <Link
                to={task.to}
                className="flex items-center gap-2.5 rounded-2xl bg-surface-container-low p-3 transition-colors hover:bg-surface-container"
              >
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${task.tone}`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {task.icon}
                  </span>
                </span>
                <span className="min-w-0 flex-1 text-[12px] font-semibold text-on-surface">
                  {task.label}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[12px] font-bold text-on-surface tabular-nums"
                >
                  {task.count}
                </span>
                <span
                  className="material-symbols-outlined text-[16px] text-on-surface-variant rtl:rotate-180"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
