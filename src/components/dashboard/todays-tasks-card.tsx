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
    <article className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm">
      <div className="flex items-start justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-title-lg text-on-surface">{t.dashboard.todayTasks}</h2>
          <p className="mt-1 font-body text-body-sm text-on-surface-variant">
            {t.dashboard.todayTasksSub}
          </p>
        </div>
        <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-surface-container-low px-2 font-headline text-label-md text-on-surface tabular-nums">
          {pending.length}
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="mt-4 rounded-lg bg-success-container/40 px-4 py-4">
          <p className="font-headline text-label-md text-on-success-container">
            {t.dashboard.allCaughtUp}
          </p>
          <p className="mt-1 font-body text-body-sm text-on-success-container/80">
            {t.dashboard.allCaughtUpDesc}
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {pending.map((task) => (
            <li key={task.id}>
              <Link
                to={task.to}
                className="flex items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface px-3 py-2.5 transition-colors hover:bg-surface-container-low"
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${task.tone}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {task.icon}
                  </span>
                </span>
                <span className="min-w-0 flex-1 font-body text-body-md text-on-surface">
                  {task.label}
                </span>
                <span
                  dir="ltr"
                  className="font-headline text-label-md text-on-surface tabular-nums"
                >
                  {task.count}
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant rtl:rotate-180"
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
