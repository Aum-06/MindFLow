// @ts-check
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "header-max-length": [2, "always", 100],
    "scope-empty": [1, "never"],
    "subject-case": [0],
  },
};
