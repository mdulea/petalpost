# Custom questions and no dietary question

A host may add up to 3 custom questions of their own, and a guest may answer each one. This narrows [decision 0002](0002-one-optional-note-per-reply.md). The note stays the one place for anything the host did not ask, such as an allergy, a late arrival or a thank-you. A custom question holds only what the host asks of every guest, such as a song request. A note mixes the answer with other text, so the host cannot read the answers to one question side by side or download them as one column.

Petalpost offers no ready-made dietary question. A dietary question asks every guest for health details such as allergies, and the reasoning of decision 0002 still holds: the free note leaves it to the guest whether to share them. A host who wants to ask anyway writes that question as a custom question, so the host chooses to ask it.

## Consequences

- Every answer is optional and holds at most 100 characters, so a custom question never blocks a reply and adds at most 3 short fields before Send reply.
- The optional note keeps its 300-character limit. The reply form leaves the topic to the guest.
- A reply keeps its answers when the guest declines, because a question can concern guests who cannot come.
- Answers are keyed by question ID in `responses.question_answers`. A reply saved before the host added a question has no answer to it, and removing a question hides its answers.
