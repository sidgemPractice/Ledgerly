import { registerWebModule, NativeModule } from 'expo';

// LedgerlyOcrModule is not available on the web platform.
class LedgerlyOcrModule extends NativeModule<{}> {}

export default registerWebModule(LedgerlyOcrModule, 'LedgerlyOcrModule');
