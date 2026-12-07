#!/usr/bin/env node
// Plan or block. No network, no staging write.
const service = process.argv[2];
const fields = {
  shop: [
    "SHOP_REPO_ROOT",
    "STOREFRONT_URL",
    "AWS_PROFILE",
    "STAGING_ACCOUNT_ID",
    "AWS_REGION",
    "STAGING_CONTEXT",
    "STAGING_NAMESPACE",
  ],
  les: ["LES_REPO_ROOT", "STOREFRONT_URL"],
};
const base = { evidenceClass: "actual", independence: "serial", applied: false };

function emit(body, code) {
  process.stdout.write(`${JSON.stringify(body)}\n`);
  process.exit(code);
}

if (!fields[service]) {
  emit(
    {
      ...base,
      verdict: "blocked",
      blockers: ["service must be shop or les"],
      nextOwner: "caller",
    },
    2,
  );
}

const missing = fields[service].filter((key) => !process.env[key]);
const url = process.env.STOREFRONT_URL || "";
const blockers = missing.map((key) => `missing ${key}`);
if (url && !url.startsWith("https://")) blockers.push("STOREFRONT_URL must be https");
if (blockers.length) {
  emit(
    { ...base, verdict: "blocked", service, missing, blockers, nextOwner: "caller" },
    2,
  );
}

const plan =
  service === "shop"
    ? {
        path: "shop-staging-files",
        commands: [
          "staging-dev-axi preflight with all five target options",
          "staging-dev-axi sync plan --file shop:<path> --task <task> --shop-root SHOP_REPO_ROOT and the same five options",
          "staging-dev-axi sync apply for that file set, --apply only when the brief authorizes it",
          "staging-dev-axi sync status --service shop --expect-task <task> --expect-task-payload <digest> --verify-hashes before and after the page check",
          "staging-dev-axi restore --manifest <saved id> for an explicit manifest workflow",
        ],
        not: [
          "LES Go build or image rollout",
          "Rails backend deploy",
          "raw pod, SSH, or legacy sync mutation",
          "a receipt-only status reported as byte proof",
        ],
      }
    : {
        path: "les-local-process",
        commands: [
          "les/scripts/run.sh with LES_REPO_ROOT and VERIFY_URL",
          "les/scripts/doctor.sh against the owned local PID",
        ],
        not: [
          "staging-dev-axi upload of Go or Rails",
          "image build or rollout",
          "killing an existing listener on 9090",
        ],
      };

emit({ ...base, verdict: "plan", service, plan, nextOwner: "brief" }, 0);
