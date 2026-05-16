function getAnswerFragments(answer) {
  return answer.match(/[A-Za-z]+|[^A-Za-z\s]+/g) || [];
}

export default function WordAnswerSlots({
  answer,
  inputValue,
  revealAnswer,
  resultState,
}) {
  const typedLetters = inputValue.split("");
  const fragments = getAnswerFragments(answer);
  let typedIndex = 0;

  return (
    <div className="answer-board" aria-live="polite">
      {fragments.map((fragment, fragmentIndex) => {
        if (!/^[A-Za-z]+$/.test(fragment)) {
          return (
            <span className="punctuation" key={`punctuation-${fragmentIndex}`}>
              {fragment}
            </span>
          );
        }

        return (
          <div className="word-group" key={`word-${fragmentIndex}`}>
            {fragment.split("").map((char, charIndex) => {
              const typedChar = typedLetters[typedIndex] || "";
              const expectedChar = char.toLowerCase();
              const isCurrent =
                !resultState &&
                !revealAnswer &&
                typedIndex === typedLetters.length;
              const isCorrect = (resultState === "correct" || revealAnswer) && typedChar;
              const isWrong = resultState === "wrong" && typedChar && typedChar !== expectedChar;

              typedIndex += 1;

              return (
                <span
                  className={[
                    "letter-slot",
                    typedChar ? "filled" : "",
                    isCurrent ? "current" : "",
                    isCorrect ? "correct" : "",
                    isWrong ? "wrong" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  key={`char-${fragmentIndex}-${charIndex}`}
                >
                  {typedChar || "\u00A0"}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
