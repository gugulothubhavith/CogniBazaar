import { PolicySection, PolicyTable } from "./policy-ui";

/**
 * Dependency inventory grouped by license family. Regenerate when dependencies
 * change: `npx license-checker --summary` in apps/web and apps/api.
 */
const MIT_PACKAGES = [
  "Next.js",
  "React & React DOM",
  "NestJS",
  "Tailwind CSS",
  "Framer Motion",
  "Radix UI",
  "Three.js",
  "Zustand",
  "TanStack Query",
  "Zod",
  "class-validator / class-transformer",
  "Socket.IO",
  "Recharts",
  "pdfkit",
  "sonner",
  "Lenis",
  "Vite",
  "React Router",
];

const ISC_PACKAGES = ["lucide-react"];

const APACHE_PACKAGES = ["Prisma", "TypeScript"];

const MIT_TEXT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

const ISC_TEXT = `Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`;

function LicenseText({ text }: { text: string }) {
  return (
    <pre className="whitespace-pre-wrap rounded-2xl border border-border bg-card/40 p-4 font-mono text-xs leading-relaxed text-muted-foreground">
      {text}
    </pre>
  );
}

export function LicensesContent() {
  return (
    <div className="space-y-8">
      <PolicySection title="Attribution">
        <p>
          CogniBazaar is built on open-source software. Each project below is © its respective
          authors and contributors and is used under the license shown. Full license and notice
          files ship inside the corresponding package in our software distribution
          (node_modules/&lt;package&gt;/LICENSE).
        </p>
        <PolicyTable
          head={["License", "Projects"]}
          rows={[
            ["MIT", MIT_PACKAGES.join(", ")],
            ["ISC", ISC_PACKAGES.join(", ")],
            ["Apache-2.0", APACHE_PACKAGES.join(", ")],
          ]}
        />
      </PolicySection>

      <PolicySection title="MIT License">
        <LicenseText text={MIT_TEXT} />
      </PolicySection>

      <PolicySection title="ISC License">
        <LicenseText text={ISC_TEXT} />
      </PolicySection>

      <PolicySection title="Apache License 2.0">
        <p>
          Packages listed under Apache-2.0 are licensed under the Apache License, Version 2.0 (the
          &ldquo;License&rdquo;); you may not use those files except in compliance with the License.
          You may obtain a copy of the License at{" "}
          <a
            href="https://www.apache.org/licenses/LICENSE-2.0"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-foreground"
          >
            apache.org/licenses/LICENSE-2.0
          </a>
          . Unless required by applicable law or agreed to in writing, software distributed under
          the License is distributed on an &ldquo;AS IS&rdquo; BASIS, WITHOUT WARRANTIES OR
          CONDITIONS OF ANY KIND, either express or implied. See the License for the specific
          language governing permissions and limitations. NOTICE files, where provided by the
          project, are preserved in our distribution.
        </p>
      </PolicySection>
    </div>
  );
}
