/**
 * Plays the user on the date / time dialogs (`@fern/core/time/pickers`): every dialog the code opens is answered at
 * once with `answer(request)` (null: cancelled); what each one showed is pushed to `shown`. Returns the stop function.
 */
import type { LocalDate, LocalTime } from '@js-joda/core';
import { useDateTimeRequest, type DateTimeRequest } from '@fern/core/time/pickers';

export function answerDialogs(
  answer: (request: DateTimeRequest) => LocalDate | LocalTime | null,
  shown?: (LocalDate | LocalTime)[],
): () => void {
  return useDateTimeRequest.subscribe(({ request }) => {
    if (request == null) return;
    shown?.push(request.initial);
    (request.answer as (value: LocalDate | LocalTime | null) => void)(answer(request));
  });
}
