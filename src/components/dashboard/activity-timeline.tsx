import type { ActivityItem, MorningCopy } from "@/lib/dashboard-morning";

export function ActivityTimeline({
  activities,
  copy,
}: {
  activities: ActivityItem[];
  copy: MorningCopy;
}) {
  return (
    <article className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm p-5">
      <h2 className="font-headline text-title-lg text-on-surface">{copy.latestActivity}</h2>
      {activities.length ? (
        <ol className="flex flex-col gap-gutter-md">
          {activities.map((activity, index) => (
            <li key={activity.id} className="relative flex gap-gutter-sm ps-gutter-md">
              <span className="absolute start-0 top-1.5 h-2 w-2 rounded-full bg-accent" />
              {index < activities.length - 1 && (
                <span className="absolute start-[3px] top-4 h-full w-px bg-outline-variant" />
              )}
              <p className="font-body text-body-md text-on-surface">{activity.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">{copy.noActivity}</p>
      )}
    </article>
  );
}
