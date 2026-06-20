import { createApp } from "./app";
import { assertFocusGatewayBootConfig, assertProductionEnvOrThrow } from "./platform/boot/validate-production-env";

assertProductionEnvOrThrow();
assertFocusGatewayBootConfig();

const port = Number(process.env.PORT || 3000);
const app = createApp();

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[saas-core] running on port ${port}`);
});
