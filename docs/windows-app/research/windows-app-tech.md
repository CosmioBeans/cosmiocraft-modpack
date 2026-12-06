# Research report: native Windows installer/manager for an open-source modpack (December 2026)

Research notes from December 2026, written while planning the Windows app. Check anything marked unverified before relying on it.

**Overall verdict:** The core idea holds up. A C# WinForms app on .NET Framework 4.8, installed per-user and code-signed, fits all three constraints: it runs on stock Windows 10 and 11, it is small, and it is less likely to trip antivirus. The plan as written misses these points:

- **.NET 10/11 doesn't officially support consumer Windows 10.** That is another reason to stay on .NET Framework.
- **You need an `.exe.config` file next to the exe** for proper high-DPI handling. You also need to raise HttpClient's 2-connection default.
- **Building with `dotnet build`:** if any `.resx` file holds images, the app needs an extra runtime DLL.
- **SignPath Foundation:**
  - It shows "SignPath Foundation" as the publisher, not your project.
  - It requires proof that the project already has a public reputation.
  - It needs an extra build pass to sign the Inno Setup uninstaller.
- **Artifact Signing is open to individuals only in the US and Canada.**
- **Signing doesn't give instant SmartScreen trust.** Reputation still builds over time, whatever the certificate type.
- **Smart App Control on Windows 11 blocks unsigned executables.** Sign every exe and DLL you ship.
- **MSIX is a bad fit.**
- **Velopack adds a Newtonsoft.Json DLL** to a .NET Framework app.
- **The Microsoft Store edition of the Minecraft launcher** uses `launcher_profiles_microsoft_store.json`, not `launcher_profiles.json`.

---

## 1. .NET Framework 4.8 / 4.8.1

**Which Windows versions include it out of the box**
- Windows 10 1903 through 22H2 include .NET Framework **4.8**. Windows 10 22H2 *can* be upgraded to 4.8.1, but does not ship with it. ([Microsoft Learn: Install .NET Framework on Windows](https://learn.microsoft.com/en-us/dotnet/framework/install/on-windows-10))
- Windows 11 21H2 shipped 4.8. Windows 11 22H2, 23H2, 24H2 and 25H2 include **4.8.1**. (same page)
- **Consequence:** target `net48`, not `net481`. A `net481` build would fail on a stock Windows 10 22H2 machine.

**Support lifecycle**
- .NET Framework follows Microsoft's Component Lifecycle Policy. The lifecycle page lists no end date for 4.7 through 4.8.1; they are supported for as long as the Windows version they run on. ([Microsoft Lifecycle: .NET Framework](https://learn.microsoft.com/en-us/lifecycle/products/microsoft-net-framework))
- 4.6.2 support ends January 12, 2027.
- Windows 10 22H2 left mainstream support on October 14, 2025 ([install page](https://learn.microsoft.com/en-us/dotnet/framework/install/on-windows-10)).
- Consumer Extended Security Updates (ESU) for Windows 10 were extended to **October 12, 2027** ([Microsoft ESU page](https://www.microsoft.com/en-us/windows/extended-security-updates)). Commercial ESU runs to October 10, 2028 ([TechRepublic ESU summary](https://www.techrepublic.com/article/news-windows-10-esu-cheat-sheet/)).

**TLS with HttpClient**
- .NET Framework uses Windows' own TLS library (Schannel), so the OS decides the version. A `net48` app gets **TLS 1.2 on Windows 10 and TLS 1.3 on Windows 11**. ([MS TLS best practices for .NET Framework](https://learn.microsoft.com/en-us/dotnet/framework/network-programming/tls))
- For apps targeting 4.7 or later, `ServicePointManager.SecurityProtocol` defaults to `SystemDefault`. Microsoft says not to set it. Hard-coding a version blocks TLS 1.3. The relevant compatibility switches already default to the secure values. No registry changes are needed. (same page)
- **Missed item:** on .NET Framework, HttpClient runs on top of `ServicePointManager`. `ServicePointManager.DefaultConnectionLimit` defaults to **2 connections per host** outside ASP.NET ([API doc](https://learn.microsoft.com/en-us/dotnet/api/system.net.servicepointmanager.defaultconnectionlimit?view=netframework-4.8); [Azure SDK blog](https://devblogs.microsoft.com/azure-sdk/net-framework-connection-pool-limits/)). Raise it at startup, or ~130 parallel jar downloads will crawl.

**JSON without extra DLLs**
- `DataContractJsonSerializer` ships in-box (System.Runtime.Serialization.dll). Microsoft now recommends System.Text.Json for most uses. ([API doc](https://learn.microsoft.com/en-us/dotnet/api/system.runtime.serialization.json.datacontractjsonserializer))
- `JavaScriptSerializer` (System.Web.Extensions.dll) is also in-box. Microsoft's own docs say to use System.Text.Json instead on 4.7.2+. ([API doc](https://learn.microsoft.com/en-us/dotnet/api/system.web.script.serialization.javascriptserializer))
- **System.Text.Json 11.0.0 on .NET Framework** pulls in 8 packages: Microsoft.Bcl.AsyncInterfaces, System.Buffers, System.IO.Pipelines, System.Memory, System.Runtime.CompilerServices.Unsafe, System.Text.Encodings.Web, System.Threading.Tasks.Extensions and System.ValueTuple ([NuGet](https://www.nuget.org/packages/System.Text.Json/)). That means several DLLs plus binding redirects.
- **Design point the plan misses:** editing `launcher_profiles.json` must preserve fields you don't model. A typed DataContract round-trip silently drops them.
  - Option 1: `JavaScriptSerializer.DeserializeObject`, which returns plain dictionaries.
  - Option 2: `JsonReaderWriterFactory`, which exposes JSON as an XML tree and writes it back.
  - Either is an in-box way to edit without losing fields.
  - This is my design inference, not a sourced claim.

**Shipping a single exe if you do take dependencies**
- **Costura.Fody** is in "maintenance mode". Its own README "strongly recommend[s]" alternatives. ([Costura README](https://github.com/Fody/Costura))
- Malware also uses Costura: its loader hook and compressed embedded DLLs appear in RAT and stealer analyses ([Pulsar RAT analysis](https://taogoldi.github.io/reverse-engineer/blog/pulsar-rat-dotnet-reversing)). The compression also raises file entropy, a classic packer signal ([Pupkin stealer analysis](https://muff-in.github.io/blog/pupkin-info-stealer-analysis)).
- **ILMerge** is marked Deprecated on NuGet. ILRepack is the maintained successor ([NuGet ILRepack](https://www.nuget.org/packages/ILRepack)).
- Microsoft's own advice: "refrain from using non-commercial packers and obfuscation software" ([Microsoft Security blog, 2018](https://www.microsoft.com/en-us/security/blog/2018/08/16/partnering-with-the-industry-to-minimize-false-positives/)).
- **Uncertain:** I found no hard data on Costura's AV detection rate. The risk is inferred from the points above.
- **Conclusion:** avoid dependencies rather than merge them.

**WinForms high-DPI (PerMonitorV2) on 4.8**
- It requires four things ([MS docs](https://learn.microsoft.com/en-us/dotnet/desktop/winforms/high-dpi-support-in-windows-forms)):
  - targeting 4.7 or later;
  - Windows 10 1703 (Creators Update) or later;
  - a Windows 10 `supportedOS` entry in the app manifest;
  - `<add key="DpiAwareness" value="PerMonitorV2"/>` in **app.config**.
- Microsoft says declaring DPI awareness in the manifest instead is "no longer recommended" because it overrides the app.config setting. So the app ships as **exe + exe.config**, not one file. That is fine behind an installer.
- Modern .NET (8 and later) has substantially better WinForms DPI scaling ([.NET 8 WinForms what's new](https://learn.microsoft.com/en-us/dotnet/desktop/winforms/whats-new/net80)). Expect to hand-fix some layouts on .NET Framework.

**Modern C# language version with net48**
- The compiler defaults to C# 7.3 for any .NET Framework target. Microsoft says using a newer `LangVersion` than the target's default is "unsupported" and can cause hard-to-diagnose errors. ([Language versioning](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-versioning))
- In practice it works for syntax-only features. **PolySharp** is a compile-time-only source generator that supplies the missing attribute types. Features that need runtime support still won't work. ([PolySharp on NuGet](https://www.nuget.org/packages/PolySharp))

**Building on GitHub Actions and Linux**
- SDK-style projects reference Microsoft.NETFramework.ReferenceAssemblies by default, so no targeting pack is needed ([MS docs](https://learn.microsoft.com/en-us/dotnet/framework/migration-guide/reference-assemblies)).
- Linux builds work with the .NET SDK alone ([Andrew Lock](https://andrewlock.net/using-reference-assemblies-to-build-net-framework-libararies-on-linux-without-mono)).
- **Gotcha:** with `dotnet build` (on any OS), `.resx` files containing non-string resources such as images and icons need two things ([GenerateResource task docs](https://learn.microsoft.com/en-us/visualstudio/msbuild/generateresource-task)):
  - `GenerateResourceUsePreserializedResources=true` in the project;
  - **System.Resources.Extensions** shipped at runtime, which is an extra DLL.
  - Workarounds: keep `.resx` string-only (set the icon via `<ApplicationIcon>`), or build with full MSBuild on a Windows runner.
- Signing and Inno Setup need Windows anyway: the Artifact Signing action is Windows-only ([azure/artifact-signing-action](https://github.com/Azure/artifact-signing-action)).
- GitHub said `windows-latest` moves to Windows Server 2025 with Visual Studio 2026 in June 2026 ([runner docs](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)). **Unverified** that the switch has happened.

**Recommendation:** Target `net48`, add no runtime NuGet dependencies, and build and sign on `windows-latest`.

---

## 2. The alternative: modern .NET

**Current versions**
- **.NET 10 is the LTS release** (Nov 11, 2025; support ends Nov 14, 2028).
- **.NET 11 is the STS release** (Nov 10, 2026; support also ends Nov 14, 2028).
- ([.NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core))

**Size, trimming and NativeAOT for WinForms**
- **Trimming is disabled for WinForms in the SDK**, because WinForms relies on built-in COM interop ([Known trimming incompatibilities](https://learn.microsoft.com/en-us/dotnet/core/deploying/trimming/incompatibilities)).
- Native AOT requires trimming, so WinForms isn't supported there either. Only community workarounds exist, such as [WinFormsComInterop](https://github.com/kant2002/WinFormsComInterop).
- **Size (old baseline, flagged):** a self-contained single-file WinForms app was about 145 MB on .NET 5 ([Hanselman](https://www.hanselman.com/blog/how-to-make-a-winforms-app-with-net-5-entirely-from-the-command-line-and-publish-as-one-selfcontained-file)). `EnableCompressionInSingleFile` reduces this at a startup cost ([single-file docs](https://learn.microsoft.com/en-us/dotnet/core/deploying/single-file/overview)).
  - I found no published .NET 10 figure. Expect tens of MB compressed versus well under 1 MB for net48.

**Is any .NET (Core) runtime preinstalled on Windows 11?**
- No. ".NET isn't tied to your version of Windows". It is installed separately, through Microsoft Update or WinGet. ([Install .NET on Windows](https://learn.microsoft.com/en-us/dotnet/core/install/windows))
- Same page: for .NET 10/11, **"Windows 10 support is limited to LTSC and Enterprise editions only."** Consumer Windows 10 Home and Pro aren't officially supported.
- .NET single-file and AOT outputs have drawn Defender ML false positives (`Wacatac.B!ml` on zipped .NET 9 AOT builds; [Dylan Beattie](https://dylanbeattie.net/2024/12/09/dotnet-9-aot-zip-file-windows-defender-false-positives.html)).

**Recommendation:** Stay on .NET Framework 4.8. Modern .NET means 30–150 MB downloads and no WinForms trimming or AOT, and it isn't officially supported on consumer Windows 10.

---

## 3. Antivirus and SmartScreen

**What triggers heuristics**
- Small, unsigned, low-prevalence binaries look like dropper stubs ([CSO Online on VirusTotal "Hello World" flags](https://www.csoonline.com/article/3216765/heres-why-the-scanners-on-virustotal-flagged-hello-world-as-harmful.html)).
- Packers and obfuscators, and bundling or installing poorly reputed files, raise false-positive rates ([Microsoft Security blog](https://www.microsoft.com/en-us/security/blog/2018/08/16/partnering-with-the-industry-to-minimize-false-positives/)).
- Hidden-window execution is a catalogued attacker technique (MITRE T1564.003, example `powershell -WindowStyle Hidden`) ([MITRE](https://attack.mitre.org/techniques/T1564/003/)).
- Defender `!ml` detections are machine-learning verdicts that are prone to false positives ([MS Q&A](https://learn.microsoft.com/en-us/answers/questions/4159550/wacatac-false-positive-outbreak)).
- Inno Setup installers have drawn `Wacatac.B!ml`. Users report fixes from signing every payload plus the installer, or from changing Inno version ([JUCE forum, Feb 2025](https://forum.juce.com/t/proactive-measures-to-prevent-inno-setup-installer-from-getting-flagged-by-windows-defender/65217)).
- **Flagged as inference:** I found no authoritative per-behaviour weighting for downloading, AppData writes, registry writes, launching java.exe or self-update. My reading: these matter most in combination. The riskiest combination is an unsigned exe that downloads and then executes an executable. Plain data files such as jars matter less.
  - **Practical rules:** never shell out to PowerShell, `cmd` or `reg.exe`; use .NET APIs directly.
  - Don't execute from `%TEMP%`.
  - Verify hashes before use.
  - Sign everything.

**360 Total Security**
- 360 uses its own QVM engine. Forum reports over many years describe QVM false positives on benign apps, and the Opera installer was once flagged ([Opera security blog](https://blogs.opera.com/security/?p=185); [Wilders thread](https://www.wilderssecurity.com/goto/post?id=2501987)). These sources are old or anecdotal.
- **Official false-positive form:** https://www.360totalsecurity.com/en/suspicion/false-positive/
  - Direct upload is limited to 20 MB. Archives must be RAR, ZIP or 7z and not encrypted.
  - An email address is required, and there is a CAPTCHA (fetched Dec 2026).
- VirusTotal lists the vendor contact as `kefu@360.cn` ([VirusTotal FP contacts](https://docs.virustotal.com/docs/false-positive-contacts)).
- Users can add files to 360's Trust List.
- Detections are usually per file hash, so expect to resubmit each release.

**Microsoft's submission portal**
- https://www.microsoft.com/en-us/wdsi/filesubmission
- Choose the "Software developer" role. Files are limited to 50 MB, and password-protected archives must use the password "infected". Sign-in is optional but lets you track results ([portal](https://www.microsoft.com/en-us/wdsi/filesubmission)).
- Microsoft runs **no allow-list program** for developers. Consistent signing with one certificate is what helps ([Defender developer FAQ](https://learn.microsoft.com/en-us/defender-xdr/developer-faq)).

**SmartScreen reputation in 2025–2026**
- SmartScreen weighs two signals: **publisher certificate reputation** and **file-hash reputation**. A signed but new file still warns, now showing the verified publisher name, until reputation builds. ([MS: SmartScreen reputation for developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation))
- Unsigned files start from zero on every release.
- **EV certificates no longer bypass SmartScreen.** "Paying a premium for EV solely to avoid SmartScreen warnings is no longer justified." EV object identifiers were removed from roots from August 2024 ([MS Q&A](https://learn.microsoft.com/en-us/answers/questions/5900208/smartscreen-reputation-reset-following-ev-certific); [DigiCert](https://knowledge.digicert.com/alerts/ev-signed-application-showing-microsoft-defender-smartscreen-warnings)).
- Building reputation can take "several weeks and hundreds of clean installs". There is no way to submit a file to speed this up for consumers (same MS page).
  - One practitioner reports warnings clearing within hours for a popular app, but never clearing between releases for a low-download one. He also saw **no continuity across releases even with the same certificate**, which contradicts Microsoft's description ([Rick Strahl, Jun 2026](https://markdownmonster.west-wind.com/blog/posts/2026/Jun/01/Windows-Protected-your-PC-Dealing-with-Windows-SmartScreen-on-Installation)).
- **Smart App Control (Windows 11) blocks unsigned executables that lack positive reputation.** It checks all executable files, not only downloads (same MS page). So the app exe, the uninstaller and every bundled DLL must be signed.
- **Outdated claim to ignore:** Velopack's signing docs still say EV certificates and Artifact Signing give instant reputation ([Velopack signing](https://docs.velopack.io/packaging/signing)). Microsoft's own docs contradict this.

**Recommendation:** Sign every PE file with one stable identity and timestamp each signature. Submit each release to Microsoft and 360 proactively, and warn early users that a SmartScreen prompt is expected.

---

## 4. Code signing for an individual's open-source project

**SignPath Foundation**
- **Requirements** ([terms](https://signpath.org/terms)):
  - an OSI-approved license for all components;
  - no proprietary components;
  - actively maintained, and **already released in the form to be signed**;
  - only your own binaries, built verifiably from the repo;
  - MFA on SignPath and the repository;
  - defined Author, Reviewer and Approver roles, with **manual approval of every signing request**;
  - a "Code signing policy" page linked from the home and download pages;
  - a privacy statement;
  - an uninstaller if the software installs;
  - **"Software must not modify the user's system configuration without proper warnings"**, so make the GPU registry tweak an explicit opt-in.
- **Reputation requirement:** the terms require "a certain verifiable reputation" for downloadable executables. In March 2026 SignPath held an application for lack of "sufficient references" and asked for articles or forum coverage ([denemo-devel mailing list](https://www.mail-archive.com/denemo-devel@gnu.org/msg12066.html)). A young modpack may be refused or delayed.
- **Publisher shown:** the certificate is issued to **"SignPath Foundation"**, so UAC and SmartScreen show that name, not your project ([LittleBigMouse SIGNING.md](https://raw.githubusercontent.com/mgth/LittleBigMouse/master/SIGNING.md); [signpath.org](https://signpath.org/)).
- **Release attribution:** every release must carry the text *"Free code signing provided by SignPath.io, certificate by SignPath Foundation"* ([terms](https://signpath.org/terms)).
- **GitHub Actions integration** ([SignPath GitHub docs](https://docs.signpath.io/trusted-build-systems/github)):
  - Upload the build with `actions/upload-artifact` (v4 or later).
  - Then call `signpath/github-action-submit-signing-request@v3` with:
    - `api-token`, `organization-id`, `project-slug`, `signing-policy-slug`;
    - `github-artifact-id` (from the upload step's output);
    - optionally `artifact-configuration-slug`, `wait-for-completion` and `output-artifact-directory`.
  - Open-source projects must build on GitHub-hosted runners. Optional policies can block re-runs and enforce branch rulesets.
  - Artifact configurations can sign files nested inside ZIP or MSI files ([SignPath artifact-config examples](https://docs.signpath.io/artifact-configuration/examples)).
- **Application process and timeline:**
  - A form asking for repo URL, license, download URL and description; prepare the code-signing policy, a code of conduct and README first ([Zenn write-up, Feb 2026](https://zenn.dev/shm_7ec/articles/signpath-oss-code-signing?locale=en)).
  - **No official turnaround time.** "A few days" is anecdotal.
- **Inno Setup conflict:** SignPath signs *after* the build, but Inno Setup signs its uninstaller *during* compilation. See section 5 for the two-pass workaround.
- **Cost:** free.

**Microsoft Artifact Signing (formerly Trusted Signing)**
- **Eligibility for public-trust certificates** ([Quickstart, updated Nov 2026](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)):
  - Organizations in the US, Canada, EU, UK, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway and Israel.
  - **Individual developers must be in the US or Canada.**
- **Identity validation for individuals:** done through Microsoft Verified ID with AU10TIX, using a government ID and a face check. The legal name and address must match the Azure billing account. Organization validation takes 1–30 business days. (same page)
- **No free, trial or sponsored Azure subscriptions** are accepted ([FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq)).
- You can't customize the certificate name; it is your validated legal name.
- **Price:** "Starts at $9.99/month" ([MS SmartScreen page](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)). Basic includes 5,000 signatures/month and Premium 100,000 ([pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/)). The pricing page itself didn't render amounts, so verify in the calculator.
- **GitHub Action:** `azure/artifact-signing-action@v2`, Windows runners only, with OIDC or client-secret authentication ([repo](https://github.com/Azure/artifact-signing-action)).
- **SmartScreen:** **no instant reputation**; it "accumulates over time" ([MS](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)).
- Certificates are short-lived. The FAQ cites three-day validity in its anti-malware (ELAM) answer, so timestamping is essential. Timestamp server: `http://timestamp.acs.microsoft.com` ([FAQ](https://learn.microsoft.com/en-us/azure/artifact-signing/faq)).

**Certum "Open Source Code Signing"**
- Cloud (SimplySign) version: **€49 gross**. Certificate-only code for your own cryptoCertum card: **€25**. Searches also showed €69 and €359 bundles, so check at checkout. ([Certum cloud product](https://shop.certum.eu/open-source-code-signing-on-simplysign.html); [code-only](https://shop.certum.eu/open-source-code-signing-code.html))
- Issued to a natural person, with "Open Source Developer" prefixed to your name in the certificate. Identity documents are required.
- Key options: the SimplySign cloud (desktop app plus a phone token app; 5,000 signatures/month) or a smart card.
- **CI automation with SimplySign isn't documented**, because it needs mobile-app codes. Treat that as a hurdle.

**OV certificates with mandatory HSM or cloud keys**
- Since June 2023, OV keys must live on a hardware token or HSM.
- Example: SSL.com OV costs **$129/yr**. Cloud signing with eSigner adds from **$20/month (20 signings)** or **$180/yr (240 signings)**. A YubiKey token is $379. ([SSL.com buy page](https://www.ssl.com/certificates/code-signing/buy/); [eSigner pricing](https://ssl.com/guide/esigner-pricing-for-code-signing/))
- Resellers list OV from about $219/yr at other certificate authorities ([SSL Dragon](https://www.ssldragon.com/ssl-certificates/code-signing/)).
- **New certificates are now capped at 460 days** (CA/B Forum ballot CSC-31, effective March 1, 2026; [CA/B Forum](https://cabforum.org/2025/11/17/ballot-csc-31-maximum-validity-reduction)). Renew yearly and keep the same certificate subject so reputation carries over ([textslashplain](https://textslashplain.com/2024/11/15/best-practices-for-smartscreen-apprep/)).

**Timestamps**
- Always use RFC 3161 timestamps (`signtool /tr <url> /td sha256 /fd sha256`). `/td` must follow `/tr`, or the timestamp uses SHA-1 ([SignTool docs](https://learn.microsoft.com/en-us/dotnet/framework/tools/signtool-exe)).
- Timestamped signatures stay valid after the certificate expires ([Time stamping Authenticode signatures](https://learn.microsoft.com/en-us/windows/win32/seccrypto/time-stamping-authenticode-signatures)).

**Recommendation:** Apply to SignPath Foundation now (free; needs an existing release and visible public references). Use Artifact Signing only if a US or Canadian individual, or an eligible organization, can hold it. Otherwise fall back to Certum Open Source (about €49/yr). Timestamp every signature.

---

## 5. Installer and updates

**Inno Setup** (current: **7.1.1** and **6.7.4**, both Oct 28, 2026; [jrsoftware](https://jrsoftware.org/isinfo.php))
- **License:** free for any use, including commercial ([license](https://jrsoftware.org/files/is/license.txt)).
- **Version 7:** adds an optional 64-bit installer and recommends switching to the `SignTool` directive ([IS7 what's new](https://jrsoftware.org/files/is7-whatsnew.htm)).
- **Per-user install** with `PrivilegesRequired=lowest` ([install-mode docs](https://jrsoftware.org/ishelp/topic_admininstallmode.htm)):
  - it never asks for elevation;
  - "auto" folder constants map to per-user folders (`{autopf}` resolves to `%LOCALAPPDATA%\Programs`);
  - `{autoprograms}` puts the Start menu shortcut in the user profile;
  - **uninstall info goes under HKCU**, so the app appears in Apps & features for that user.
- **Signing the installer and the uninstaller** ([SignTool](https://jrsoftware.org/ishelp/topic_setup_signtool.htm); [SignedUninstaller](https://jrsoftware.org/ishelp/topic_setup_signeduninstaller.htm)):
  - The `SignTool` directive (defined with `ISCC /S` or `--signtool`) signs Setup, the uninstaller and Setup's temporary self-copies during compilation. Multiple SignTool lines are allowed.
  - If you sign Setup yourself afterwards, the uninstaller and temp copies stay unsigned unless `SignedUninstaller=yes`. Security software can block unsigned temp copies.
  - **With SignPath (post-build signing):** use `SignedUninstaller=yes` plus `SignedUninstallerDir`.
    - Pass 1: build the app and generate the uninstaller stub, then sign both through SignPath.
    - Pass 2: compile the installer embedding the signed uninstaller, then sign the setup exe.
    - The stub is regenerated when the Inno Setup version or settings such as the icon change.
    - Others hit the same SignPath/uninstaller problem ([Inno forum](https://groups.google.com/g/innosetup/c/pzcGWP5jOtY)).
    - **Unverified:** whether SignPath accepts signing Inno's stub (custom license) under its "own binaries / OSI license" rules. Ask them during onboarding. At least one SignPath-signed project ships Inno installers ([AUTO-MAS overview](https://deepwiki.com/AUTO-MAS-Project/AUTO-MAS/9.2-code-signing-and-installer-creation)).
  - **With Artifact Signing,** the `SignTool` directive can call signtool with Microsoft's signing plugin directly, in one pass.
- **Upgrade in place:** keep `AppId` constant. It names the uninstall registry key (`<AppId>_is1`) and is how Setup recognises an existing install. Changing it creates a duplicate Apps & features entry. ([AppId docs](https://jrsoftware.org/ishelp/topic_setup_appid.htm); [Inno FAQ](https://jrsoftware.org/isfaq.php))
- **Closing the running app** ([CloseApplications](https://jrsoftware.org/ishelp/topic_setup_closeapplications.htm); [filter](https://jrsoftware.org/ishelp/topic_setup_closeapplicationsfilter.htm); [AppMutex](https://jrsoftware.org/ishelp/topic_setup_appmutex.htm)):
  - `CloseApplications=yes` (the default) uses Windows Restart Manager to detect and close apps holding files being replaced. In silent mode it always closes and restarts them.
  - The default filter checks `*.exe,*.dll,*.chm`.
  - Also set `AppMutex` to the app's single-instance mutex name. Both Setup and Uninstall then detect the running app.

**MSIX: a bad fit**
- For packaged desktop apps, **newly created files under `%APPDATA%` are redirected to a private per-package location**, visible only to that app and deleted on uninstall. Edits to existing files go to the real location. **HKCU writes are copied to a private per-app hive.** ([How packaged desktop apps run](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-behind-the-scenes); [Flexible virtualization](https://learn.microsoft.com/en-us/windows/msix/desktop/flexible-virtualization))
  - New mod jars in `.minecraft\mods` would be invisible to the Minecraft launcher.
  - The GPU-preference value written to HKCU would never reach the real registry.
- **Ways out** (same flexible-virtualization page):
  - the `unvirtualizedResources` *restricted* capability with `FileSystemWriteVirtualization` / `RegistryWriteVirtualization` set to disabled (Windows 10 1903+, all-or-nothing);
  - Windows 11 only: per-folder `virtualization:ExcludedDirectory` / `ExcludedKey` entries.
  - The Store needs a justification before it approves restricted capabilities ([community note](https://techcommunity.microsoft.com/discussions/msix-discussions/write-to-non-virtualized-appdata-location-from-msix-installed-binary/1512850/replies/1521801)).
  - **Unverified:** whether java.exe launched as a child process inherits the virtualization.
- Sideloaded MSIX also needs a trusted signing certificate anyway.
- **Conclusion:** MSIX adds risk and complexity with no benefit for this use case.

**Velopack**
- **.NET Framework support:** yes. `--framework net48` (or net481) makes Setup install the framework if missing ([bootstrapping](https://docs.velopack.io/packaging/bootstrapping)).
- **Install layout:** per-user to `%LocalAppData%\{packId}`, with no elevation. A `current` folder holds the app, a stub exe sits at the root, and `Update.exe` replaces `current` as a whole on update, killing processes that lock it ([Windows packaging](https://docs.velopack.io/packaging/operating-systems/windows)).
- **Dependencies:** the Velopack NuGet library for net472 depends on **Newtonsoft.Json**, which breaks the "no extra DLLs" goal ([NuGet](https://www.nuget.org/packages/Velopack)).
- **Signing:** via `--signParams`, `--signTemplate` or `--azureTrustedSignFile` ([signing](https://docs.velopack.io/packaging/signing)). Its docs warn that AV can lock files and block updates.
- **AV reports:** I found **no Velopack-specific AV false-positive reports** (searched; inconclusive).
- **Verdict:** it duplicates what Inno Setup plus a simple update check already gives you.

**winget**
- **Submission** is a pull request to `microsoft/winget-pkgs`, made by hand or with `wingetcreate` ([Submit your manifest](https://learn.microsoft.com/en-us/windows/package-manager/package/repository); [manifest docs](https://learn.microsoft.com/en-us/windows/package-manager/package/manifest)). Requirements:
  - **installer types:** exe, msi, msix, inno, wix, nullsoft, appx, zip and others. For `inno`, the silent switches are filled in automatically;
  - **`InstallerSha256`** for each installer;
  - the installer must support non-interactive install;
  - the URL must be HTTPS and come directly from the publisher's release location (GitHub Releases is fine);
  - install and uninstall must work for both administrators and non-administrators.
- **Validation:** static and dynamic scans through **several antivirus engines plus a Defender full scan** (labels `Binary-Validation-Error`, `Validation-Defender-Error`), URL reputation checks, then moderator review.
- **Benefit:** winget downloads aren't made through a browser, so they typically skip the SmartScreen "unrecognized app" prompt ([Rick Strahl](https://markdownmonster.west-wind.com/blog/posts/2026/Jun/01/Windows-Protected-your-PC-Dealing-with-Windows-SmartScreen-on-Installation)). **Unverified**: whether current winget sets Mark-of-the-Web on downloads.
- No source says a winget listing improves SmartScreen reputation itself.
- **Related option the plan misses:** Microsoft Store registration is now **free for individuals**. EXE or MSI installers must be signed by you with a trusted certificate; the Store doesn't re-sign them ([Windows dev blog, Sep 2025](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/); [code signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)).

**Recommendation:** Use Inno Setup with `PrivilegesRequired=lowest`, a fixed `AppId` GUID, signing via `SignTool` or the two-pass `SignedUninstaller` flow, and `AppMutex` plus `CloseApplications`. Skip MSIX and Velopack. Add a winget manifest once releases are signed.

---

## 6. Windows behaviours the program should handle

**Files in use**
- Try opening the file with `FileShare.None`. A sharing violation (Win32 error 32 or 33) means it's locked.
- To name the process holding it, use Restart Manager: `RmStartSession`, then `RmRegisterResources` with the file paths, then `RmGetList`, which returns `RM_PROCESS_INFO` records, then `RmEndSession` ([Restart Manager functions](https://learn.microsoft.com/en-us/windows/win32/rstmgr/functions); [RmGetList](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmgetlist)). Register files in batches; each call is expensive ([primary installer guide](https://learn.microsoft.com/en-us/windows/win32/rstmgr/using-restart-manager-with-a-primary-installer)).
- Typical case: `javaw.exe`, meaning Minecraft is running. Ask the user to close it rather than killing it.
- Write downloads to a temp file in the same folder, verify the SHA-512, then rename into place.

**Long paths**
- OS-wide long-path support needs **both** the HKLM `LongPathsEnabled=1` value (admin only, off by default) **and** `longPathAware` in the app manifest ([Maximum path length](https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation)).
- Apps targeting .NET Framework 4.6.2+ support long paths in managed code by default ([.NET 4.6.2 long paths](https://learn.microsoft.com/archive/blogs/jeremykuhne/net-4-6-2-and-long-paths-on-windows-10)).
- A per-user app can't set the HKLM value. So add `longPathAware`, use `\\?\`-prefixed paths for deep paths, and show a clear error if a path exceeds 260 characters.

**Running java.exe: visible or hidden**
- Launch `java.exe` directly, with no `cmd` or PowerShell wrapper. Set `CreateNoWindow=true` with redirected stdout and stderr, and stream the output into the app's own log window.
- That pattern is normal for GUI apps. What AV logic keys on is script hosts with hidden windows, such as `powershell -WindowStyle Hidden` (MITRE T1564.003; [MITRE](https://attack.mitre.org/techniques/T1564/003/)).
- **Flagged:** no authoritative source on how AV treats `CreateNoWindow` specifically; this is an inference.
- Run the NeoForge installer only after its SHA-512 is verified, from a visible named folder, not `%TEMP%`.
- The headless flag `--install-client [dir]` (alias `--installClient`) comes from a third-party reproduction of the installer's `--help` output ([guide](https://blog.moddingcommunity.com/how-to-install-neoforge-for-minecraft-client-server/)). Confirm against the actual jar.

**Single instance**
- Use a named `Mutex` (`Local\<AppId>` for one per session). A second instance signals the first, for example through a named `EventWaitHandle` or `SetForegroundWindow`, and exits ([TechNet sample](https://learn.microsoft.com/en-us/archive/technet-wiki/34423.create-a-single-instance-desktop-application); [CodeProject](https://www.codeproject.com/KB/cs/singleinstanceapplication.aspx)).
- Reuse the same mutex name for Inno Setup's `AppMutex`.

**Other items the plan misses**
- **Microsoft Store launcher:** it keeps profiles in `launcher_profiles_microsoft_store.json`. Detect both files ([Minecraft Wiki](https://minecraft.wiki/w/Minecraft_launcher); [Forge known issues](https://forums.minecraftforge.net/announcement/16-known-issues-regarding-the-new-minecraft-launcher-from-the-microsoft-store/)).
- **GPU preference:** the value lives under `HKCU\Software\Microsoft\DirectX\UserGpuPreferences`. The name is the full path of the exact `javaw.exe` the launcher uses, and the data is `GpuPreference=2;`. It has no effect on single-GPU machines ([third-party guide](https://blog.usro.net/2025/04/how-to-set-gpu-priority-via-windows-registry/); [MS Q&A](https://learn.microsoft.com/en-us/answers/questions/3934761/how-to-force-windows11-to-prioritize-one-gpu-over)). Not officially documented. Make it opt-in; SignPath's terms require a warning before changing system configuration.
- **Self-update:** downloading and running an exe is the classic dropper pattern. Before running a downloaded installer, check its Authenticode signature (for example with WinVerifyTrust) and its published hash ([textslashplain](https://textslashplain.com/2024/11/15/best-practices-for-smartscreen-apprep/)). Or simply open the GitHub release page in the browser.

**Recommendation:** Build in Restart Manager lock detection, atomic hash-verified writes, a session mutex shared with Inno's `AppMutex`, and direct non-shell launching of java.exe with its output shown in the UI.

---

## Recommended stack

1. **App**
   - C# WinForms, SDK-style project targeting **`net48`**; `LangVersion` 12–14 with PolySharp (compile-time only).
   - **No runtime NuGet packages and no Costura or ILMerge.** Output is `App.exe` + `App.exe.config` (PerMonitorV2).
   - Manifest: Windows 10 `supportedOS` and `longPathAware`.
   - JSON: `DataContractJsonSerializer` for your own manifest; a field-preserving tree edit for launcher profiles (both `launcher_profiles*.json` variants).
   - HTTP: one static `HttpClient`; leave `SecurityProtocol` unset; raise `DefaultConnectionLimit`.
   - Registry via `Microsoft.Win32.Registry` (HKCU only, opt-in GPU tweak).
   - Launch `java.exe` directly with captured output.
2. **Build:** GitHub Actions on `windows-latest`. Keep `.resx` files string-only, or build with full MSBuild.
3. **Installer**
   - Inno Setup 6.7.x or 7.x, `PrivilegesRequired=lowest`, fixed `AppId` GUID, `{autoprograms}` shortcut.
   - `AppMutex` + `CloseApplications=yes`.
   - Signed uninstaller: `SignTool` directive with Artifact Signing, or the two-pass `SignedUninstallerDir` flow with SignPath.
   - Silent switches for winget.
4. **Signing:** in order of preference, SignPath Foundation (free; publisher shows "SignPath Foundation"), then Artifact Signing (if eligible, about $9.99/month), then Certum Open Source (about €49) or an OV certificate (from about $129/yr plus cloud-key fees). RFC 3161 SHA-256 timestamps on every file.
5. **Updates:** the app checks GitHub Releases. Before running a downloaded installer, check its signature and hash, or just open the release page. No Velopack, no MSIX.
6. **Reputation and AV:**
   - Each release: VirusTotal check, Microsoft WDSI submission as Software developer, and 360's false-positive form.
   - Publish a winget manifest; optionally a Microsoft Store listing of the signed EXE installer.
   - Tell users a SmartScreen prompt showing the verified publisher is expected for early releases.

**Items to verify before acting:**
- SignPath approval time, and whether it accepts the Inno uninstaller stub.
- Current Artifact Signing prices.
- Certum's checkout price.
- How large a .NET 10 WinForms single-file build actually is.
- Whether winget sets Mark-of-the-Web on downloads.
- The NeoForge installer's CLI flags.
- Whether the windows-2025 runner has switched to VS 2026.
