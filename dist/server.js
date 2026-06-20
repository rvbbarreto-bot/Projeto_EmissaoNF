"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const validate_production_env_1 = require("./platform/boot/validate-production-env");
(0, validate_production_env_1.assertProductionEnvOrThrow)();
(0, validate_production_env_1.assertFocusGatewayBootConfig)();
const port = Number(process.env.PORT || 3000);
const app = (0, app_1.createApp)();
app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`[saas-core] running on port ${port}`);
});
