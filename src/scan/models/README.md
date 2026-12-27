# Modelos de leitura

Usados por `src/scan/reader.worker.ts` para ler o texto das cartas no celular. São cópias sem alteração dos modelos da
PaddlePaddle, com licença Apache-2.0 (ver `LICENSE`).

| Arquivo | Origem |
|---|---|
| `det.onnx` | `inference.onnx` de https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_det_onnx |
| `rec.onnx` | `inference.onnx` de https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx |
| `characters.txt` | `character_dict`, em `inference.yml` do segundo, um caractere por linha |

O tamanho e o SHA-256 de cada um são conferidos em `src/scan/assets.test.ts`.
