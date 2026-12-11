// Indonesian sentences in the lessons name Arabic letters inline ("Bentuk ب, ت dan ث sama").
// Left alone, the browser renders those letters in the Latin font, very small, and runs of
// letters separated by spaces flip into right-to-left order, so "ا ب ت ث" reads as ث ت ب ا to
// a beginner scanning the sentence. Each Arabic word is isolated in its own <bdi> (keeping the
// sentence order) and set in the Arabic font. Whole Arabic passages are not shown with this:
// they are rendered as their own right-to-left blocks.

const ARABIC_WORD = /([؀-ۿ]+)/;

export function MixedText({ text }: { text: string }) {
  const parts = text.split(ARABIC_WORD);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <bdi key={index} lang="ar" className="font-arabic text-[1.3em] leading-none">
            {part}
          </bdi>
        ) : (
          part
        )
      )}
    </>
  );
}
