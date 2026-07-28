import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const sourceUrl =
  "https://raw.githubusercontent.com/nestjs/awesome-nestjs/master/README.md";
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const referencePath = resolve(scriptDirectory, "../references/awesome-nestjs.md");
const metadataPath = resolve(scriptDirectory, "../references/source.json");

async function updateReference() {
  const response = await fetch(sourceUrl, {
    headers: {
      Accept: "text/markdown,text/plain",
      "User-Agent": "nestjs-resource-advisor-skill",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Unable to download Awesome NestJS: ${response.status} ${response.statusText}`,
    );
  }

  const content = await response.text();
  if (!/(?:#\s+|<h1[^>]*>\s*)Awesome NestJS/i.test(content)) {
    throw new Error("Downloaded content is not the Awesome NestJS README.");
  }

  await mkdir(dirname(referencePath), { recursive: true });
  await writeFile(referencePath, content, "utf8");
  await writeFile(
    metadataPath,
    `${JSON.stringify(
      {
        source: sourceUrl,
        repository: "nestjs/awesome-nestjs",
        branch: "master",
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  console.log(`Updated ${referencePath}`);
}

updateReference().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});