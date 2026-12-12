using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program
{
    private const string Host = "habits.waozi.xyz";

    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        using var window = new Form { Text = "Habits", Width = 980, Height = 800 };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        window.Controls.Add(view);
        bool smoke = Array.IndexOf(args, "--smoke-test") >= 0;
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Waozi", "Habits");
        // The bundled assets, including the ZX image and the WebAssembly worker,
        // are mapped locally. Only account and sync requests need the network.
        var assets = Directory.CreateTempSubdirectory("habits-");
        window.Shown += async (_, _) => {
            try {
                var assembly = Assembly.GetExecutingAssembly();
                foreach (string resource in assembly.GetManifestResourceNames()) {
                    if (!resource.StartsWith("site/", StringComparison.Ordinal)) continue;
                    using var source = assembly.GetManifestResourceStream(resource)!;
                    using var file = File.Create(Path.Combine(assets.FullName, Path.GetFileName(resource)));
                    source.CopyTo(file);
                }
                var env = await CoreWebView2Environment.CreateAsync(null, smoke ? Path.Combine(assets.FullName, "profile") : data);
                await view.EnsureCoreWebView2Async(env);
                view.CoreWebView2.SetVirtualHostNameToFolderMapping(Host, assets.FullName, CoreWebView2HostResourceAccessKind.Deny);
                view.CoreWebView2.NavigationStarting += (_, e) => {
                    var uri = new Uri(e.Uri);
                    e.Cancel = uri.Scheme != "https" || uri.Host != Host || !uri.IsDefaultPort;
                };
                view.CoreWebView2.NewWindowRequested += (_, e) => e.Handled = true;
                view.Source = new Uri("https://" + Host + "/index.html");
                if (smoke) {
                    for (int i = 0; i < 90; i++) {
                        await System.Threading.Tasks.Task.Delay(1000);
                        if (await view.ExecuteScriptAsync("document.querySelectorAll('button').length > 0 && document.body.innerText.trim().length > 5") == "true") {
                            window.Close();
                            return;
                        }
                    }
                    throw new TimeoutException("Habits did not render");
                }
            } catch (Exception e) {
                Environment.ExitCode = 1;
                if (!smoke) MessageBox.Show(e.Message, "Habits", MessageBoxButtons.OK, MessageBoxIcon.Error);
                window.Close();
            }
        };
        Application.Run(window);
        view.Dispose();
        try { assets.Delete(true); } catch (IOException) { /* WebView2 may still be exiting. */ }
    }
}
