/**
 * Import screen state (Kotlin `ImportViewModel`): the step (choose the app → instructions → importing → result), the
 * chosen app, the progress and the result; picking and importing the file, skip / finish (opened from onboarding:
 * hands back to it) and the back handling.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { pickFile } from '@fern/core/files';
import { EMPTY_IMPORT_RESULT, type ImportResult } from '@fern/features/backup/logic/importResult';
import { importFinished, importSkip } from '@fern/features/onboarding/logic/onboardingFlow';
import { useBackHandler } from '@fern/navigation/routing';
import { importFile } from '../logic/importFile';
import type { ImportType } from '../logic/importType';
import { yieldToUi } from '@fern/core/scheduling';
import { actionFailed } from '@fern/core/failures';

export enum ImportStep {
  IMPORT_FROM = 'IMPORT_FROM',
  INSTRUCTIONS = 'INSTRUCTIONS',
  LOADING = 'LOADING',
  RESULT = 'RESULT',
}

export function useImportScreen(launchedFromOnboarding: boolean) {
  const [importStep, setImportStep] = useState(ImportStep.IMPORT_FROM);
  const [importType, setImportType] = useState<ImportType | null>(null);
  const [importProgressPercent, setImportProgressPercent] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  /** `true` = handled (Kotlin `nav.onBackPressed[screen]`). */
  const onBackPressed = (): boolean => {
    switch (importStep) {
      case ImportStep.IMPORT_FROM:
        return false;
      case ImportStep.INSTRUCTIONS:
        setImportStep(ImportStep.IMPORT_FROM);
        return true;
      case ImportStep.LOADING:
        // do nothing, disable back
        return true;
      case ImportStep.RESULT:
        setImportStep(ImportStep.IMPORT_FROM);
        return true;
    }
  };
  useBackHandler(onBackPressed);

  const uploadFile = async (): Promise<void> => {
    if (importType == null) return;
    const fileUri = await pickFile();
    if (fileUri == null) return;
    setImportStep(ImportStep.LOADING);
    // the progress step is on screen before the file is read and parsed
    await yieldToUi();
    let result: ImportResult;
    try {
      result = await importFile(fileUri, importType, (progressPercent) =>
        setImportProgressPercent(Math.round(progressPercent * 100)),
      );
    } catch (e) {
      // the failure is shown (nothing was imported: the result says 0, which alone read like an empty file), and the
      // screen leaves the LOADING step that back can't leave
      actionFailed('import')(e);
      result = EMPTY_IMPORT_RESULT;
    }
    setImportResult(result);
    setImportStep(ImportStep.RESULT);
  };

  return {
    importStep,
    importType,
    importProgressPercent,
    importResult,

    /** the in-screen back button: the step's back handling, else go back */
    back: (): void => {
      if (!onBackPressed() && router.canGoBack()) router.back();
    },
    setImportType: (type: ImportType): void => {
      setImportType(type);
      setImportStep(ImportStep.INSTRUCTIONS);
    },
    uploadFile: (): void => void uploadFile().catch((e: unknown) => console.error('[import] import failed', e)),
    skip: (): void => {
      if (launchedFromOnboarding) importSkip();
      router.back();
      setImportStep(ImportStep.IMPORT_FROM);
    },
    finish: (): void => {
      if (launchedFromOnboarding) importFinished((importResult?.transactionsImported ?? 0) > 0);
      router.back();
      setImportStep(ImportStep.IMPORT_FROM);
    },
  };
}
