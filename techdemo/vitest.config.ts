import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {defineConfig} from "vitest/config";

const common = fileURLToPath(new URL("../../common/", import.meta.url));
const orc = fileURLToPath(new URL("../../orc/", import.meta.url));

export default defineConfig({
    resolve: {
        alias: existsSync(common) && existsSync(orc) ? [
            {find: /^@voxmate\/voxmate$/, replacement: `${common}voxmate.ts`},
            {find: /^@voxmate\/voxmate\/types$/, replacement: `${common}types.d.ts`},
            {find: /^@voxmate\/voxmate\/utility\/(.+)$/, replacement: `${common}utility/$1.ts`},
            {find: /^@voxmate\/orc\/(.+)$/, replacement: `${orc}$1.ts`}
        ] : []
    },
    test: {
        include: ["**/*.test.ts"], exclude: ["node_modules"]
    }
});
