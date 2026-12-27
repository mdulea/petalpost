declare const htmlToImage: {
  toPng(node: HTMLElement, options?: { pixelRatio?: number }): Promise<string>;
};

interface Window {
  va?: (...args: unknown[]) => void;
  vaq?: IArguments[];
}
