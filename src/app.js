import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";

import { forwardRequest } from "./api/quran.js";

const app = express();

app.use(morgan("dev"));
app.use(helmet());
app.use(cors());
app.use(express.json());

app.use(async (req, res) => {
  forwardRequest(req, res);
});

export default app;
