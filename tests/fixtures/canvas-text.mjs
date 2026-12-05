export async function watchCanvasText(page) {
  await page.evaluate(() => {
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    window.canvasText = new Map();
    CanvasRenderingContext2D.prototype.fillText = function (label,...args) {
      if (this.canvas === document.querySelector("canvas")) window.canvasText.set(label,this.fillStyle);
      return fillText.call(this,label,...args);
    };
  });
  return {
    clear:() => page.evaluate(() => window.canvasText.clear()),
    read:() => page.evaluate(() => Object.fromEntries(window.canvasText)),
  };
}
