package com.millingworks.crm;

import android.content.Context;
import android.print.PrintManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativePrint")
public class NativePrintPlugin extends Plugin {
    @PluginMethod
    public void print(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                manager.print("Milling Works", getBridge().getWebView().createPrintDocumentAdapter("Milling Works"), null);
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not open printing.", error);
            }
        });
    }
}
