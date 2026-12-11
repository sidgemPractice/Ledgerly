import { NativeModule, requireNativeModule } from 'expo';

declare class LedgerlyOcrModule extends NativeModule<{}> {
  recognizeAsync(uri: string): Promise<string>;
}

export default requireNativeModule<LedgerlyOcrModule>('LedgerlyOcr');
