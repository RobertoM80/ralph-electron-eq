const path = require("node:path");
const HtmlWebpackPlugin = require("html-webpack-plugin");

const mode = process.env.NODE_ENV === "production" ? "production" : "development";

module.exports = [
  {
    mode,
    target: "electron-main",
    entry: {
      main: ["./src/main/main.ts", "./src/main/assets/tray.png", "./src/main/assets/tray@2x.png"],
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
        },
        {
          test: /\.png$/,
          type: "asset/resource",
          generator: { filename: "[name][ext]" }
        }
      ]
    }
  },
  {
    mode,
    target: "electron-renderer",
    devtool: mode === "production" ? false : "source-map", // the default (eval) is blocked by the page CSP
    entry: [
      "./src/renderer/renderer.ts",
      "./src/renderer/styles.css",
      path.resolve(
        __dirname,
        "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2"
      )
    ],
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
        },
        {
          // Copied as they are; index.html links the stylesheet, which loads the font.
          test: /\.(css|woff2)$/,
          type: "asset/resource",
          generator: { filename: "[name][ext]" }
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
