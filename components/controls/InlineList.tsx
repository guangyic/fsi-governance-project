/** A list read as one line of text, items separated by a middle dot (some items contain commas). */
export function InlineList({ items, testId }: { items: { key: string; label: string }[]; testId?: string }) {
  return (
    <ul className="inline" data-testid={testId}>
      {items.map((item) => (
        <li
          key={item.key}
          className="inline before:mx-1.5 before:text-muted before:content-['\00B7'] first:before:mx-0 first:before:content-none"
        >
          {item.label}
        </li>
      ))}
    </ul>
  );
}
