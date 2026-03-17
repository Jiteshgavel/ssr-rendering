"use client";

import React from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle } from "lucide-react";

export function FFmpegStatus() {
  return (
    <Alert className="mb-4 border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20">
      <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
      <AlertDescription className="text-green-800 dark:text-green-200">
        <div className="space-y-2">
          <p className="font-medium">Browser-based FFmpeg Ready</p>
          <p className="text-sm">
            Audio extraction will be performed directly in your browser using WebAssembly FFmpeg. 
            No server-side installation required!
          </p>
        </div>
      </AlertDescription>
    </Alert>
  );
}

