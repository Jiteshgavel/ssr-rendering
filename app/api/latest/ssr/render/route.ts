// import { RenderRequest } from "@/components/editor/version-7.0.0/types";
// import { executeApi } from "@/components/editor/version-7.0.0/ssr-helpers/api-response";
// import { startRendering } from "@/components/editor/version-7.0.0/ssr-helpers/custom-renderer";

// /**
//  * POST endpoint handler for rendering media using Remotion SSR
//  */
// export const POST = executeApi(RenderRequest, async (req, body) => {
//   console.log("Received body:", JSON.stringify(body, null, 2));
//   console.log("inputProps:", JSON.stringify(body.inputProps, null, 2));

  
//   console.log("Starting render with the following parameters:") ;
//   console.log("id:", body.id);
//   console.log("inputProps:", body.inputProps);


//   try {


//     // Start the rendering process using our custom renderer
//     const renderId = await startRendering(body.id, body.inputProps);

//     return { renderId };
//   } catch (error) {
//     console.error("Error in renderMedia:", error);
//     throw error;
//   }
// });

import { NextResponse } from "next/server";
// import mysql from 'mysql2/promise';
import db from "@/lib/db";
import crypto from "crypto";
import { exit } from "process";
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const renderId = crypto.randomUUID();

    await db.query(
      `INSERT INTO render_jobs 
      (render_id, composition_id, input_props, status) 
      VALUES (?, ?, ?, 'pending')`,
      [
        renderId,
        'Video',
        JSON.stringify(body.inputProps)
      ]
    );

    return NextResponse.json({
      success: true,
      renderId,
      status: "queued"
    });

  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { success: false, error: "Database error" },
      { status: 500 }
    );
  }
}


