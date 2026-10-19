// TEMPORARY toolchain smoke test (replaced by the ported app shell).
import * as Effect from 'effect/Effect';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Column } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { Color } from '@ivy/compose/ui/graphics';
import { toBigDecimal } from '@ivy/java/math';
import { DateTimeFormatter, LocalDateTime } from '@ivy/java/time';
import { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { R } from '@ivy/R';
import { stringResource } from '@ivy/compose/resources';

export namespace Smoke {
  export const answer = Effect.runSync(Effect.succeed(42n));
}

export default function App() {
  const v = toBigDecimal(100.0).div(toBigDecimal(3.0)).toPlainString();
  const d = DateTimeFormatter.ofPattern('EEE, dd MMM').format(LocalDateTime.of(2024, 3, 5, 14, 7));
  const e = AccountEntity.encodeToString(AccountEntity.create({ name: 'Cash', color: -1 }));
  const n = NotBlankTrimmedString.unsafe(' x ').value;
  return (
    <SafeAreaProvider>
      <Column modifier={Modifier.fillMaxSize().padding(24).background(Color(0xff6b4dff))}>
        <Text
          text={`${stringResource(R.string.accounts)} ${v} ${d} ${n} ${String(Smoke.answer)}`}
          color={Color.White}
        />
        <Text text={e} color={Color.White} />
      </Column>
    </SafeAreaProvider>
  );
}
