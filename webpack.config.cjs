const path = require("node:path");
const HtmlWebpackPlugin = require("html-webpack-plugin");

const mode = process.env.NODE_ENV === "production" ? "production" : "development";

module.exports = [
  {
    mode,
    target: "electron-main",
    entry: {
      main: "./src/main/main.ts",
      preload: "./src/main/preload.ts"
    },
    output: {
      path: path.resolve(__dirname, "dist"),
      filename: "[name].js"
    },
    resolve: {
      extensions: [".ts", ".js"]
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          use: "ts-loader",
          exclude: /node_modules/
        }
      ]
    }
  },
  {
    mode,
    target: "electron-renderer",
    devtool: mode === "production" ? false : "source-map", // the default (eval) is blocked by the page CSP
    entry: "./src/renderer/renderer.ts",
    output: {
      path: path.resolve(__dirname, "dist/renderer"),
      filename: "renderer.js"
    },
    resolve: {
      extensions: [".ts", ".js"]
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          use: "ts-loader",
          exclude: /node_modules/
        }
      ]
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: "./src/renderer/index.html"
      })
    ]
  }
];
