import type { ActivityItem, MorningCopy } from "@/lib/dashboard-morning";

const DOT_COLORS = ["#047857", "#10B981"] as const;

export function ActivityTimeline({
  activities,
  copy,
}: {
  activities: ActivityItem[];
  copy: MorningCopy;
}) {
  return (
    <article className="flex flex-col gap-3 apple-card rounded-3xl p-5">
      <h2 className="font-headline text-[15px] font-bold text-on-surface">{copy.latestActivity}</h2>
      {activities.length ? (
        <ul className="flex flex-col gap-2.5 text-[12px] text-on-surface-variant">
          {activities.map((activity, index) => (
            <li key={activity.id} className="flex items-center gap-2.5">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: DOT_COLORS[index % DOT_COLORS.length] }}
                aria-hidden="true"
              />
              <span>{activity.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-on-surface-variant">{copy.noActivity}</p>
      )}
    </article>
  );
}
