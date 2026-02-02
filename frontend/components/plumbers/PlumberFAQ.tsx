type FAQItem = {
  question: string;
  answer: string;
};

type PlumberFAQProps = {
  items?: FAQItem[];
};

const defaultItems: FAQItem[] = [
  {
    question: "Can the AI receptionist handle emergency calls?",
    answer:
      "Yes. Mark calls as emergency and route them instantly to your on-call tech or dispatch number.",
  },
  {
    question: "Does it work after-hours?",
    answer:
      "After-hours calls get answered, summarized, and captured so you wake up to a ready-to-book queue.",
  },
  {
    question: "How fast can I launch?",
    answer: "Most plumbers go live in under an hour with a guided setup and import of service areas.",
  },
  {
    question: "Can I review transcripts before booking?",
    answer: "Yes. You can require approval for new leads and see full call transcripts any time.",
  },
];

export default function PlumberFAQ({ items = defaultItems }: PlumberFAQProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => (
        <div key={item.question} className="rounded-2xl border border-border bg-surface p-5 shadow-soft space-y-2">
          <h3 className="text-base font-semibold text-text">{item.question}</h3>
          <p className="text-sm text-muted">{item.answer}</p>
        </div>
      ))}
    </div>
  );
}
