// Auto-exported from evolutionary Lenia discovery (seed 20261208)
// Each seedPng is a 128x128 grayscale PNG (gliders aligned to +X heading = 0 rad).
export const SPECIES = [
  {
    "id": "SP-01",
    "name": "Lunavelum celeris",
    "archetype": "GLIDER",
    "note": "Swift cyan crescent glider with a bifurcated trailing wake, slicing cleanly across the abyss at nearly one pixel per step.",
    "isGlider": true,
    "palette": {
      "accent": "#62daec",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          10,
          40,
          66
        ],
        [
          22,
          128,
          162
        ],
        [
          98,
          218,
          236
        ],
        [
          236,
          252,
          255
        ]
      ]
    },
    "genome": {
      "R": 29.6379,
      "k": 3,
      "betas": [
        0.928771,
        0.438689,
        1.0
      ],
      "centers": [
        0.198104,
        0.568567,
        0.642473
      ],
      "widths": [
        0.060936,
        0.06,
        0.131472
      ],
      "mu": 0.263357,
      "sigma": 0.037479
    },
    "metrics": {
      "speed": 0.982,
      "omegaDeg": 0.0,
      "osc": 0.0,
      "symmetry": "C2",
      "rg": 15.3
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAAAAADmVT4XAAAFSElEQVR42u2YSXPbyBXHXy9AYyFIijRpUYtJ2VUzNbnklO//AXJMpXKYykxNHMlDkaZICEvvLwfKjuTkQCTQpFLVvyPYQP/5+m39AAKBQCAQCAQCgUAgEAgEAoFAIPA/hvy372OEBMEj/tYCmIuSlKaJyhpqrFdOOvvbCCAIiZ6cLXHBcVClFVPSlLpUtdLa4SsLSFR0469m36Xvk2Rcj8p8j/uy3qrPqmzKsnlUurMC3mVt/m58c5P8wf7AzjLLPQWA9vG+Wbfr/edtHte8bWTXc2CnL6Xnlzc3V9fXs/PhSFCKFAAgyucXk0EcJ3EeCQreo38tAeL8w+rqZrGaL6YDQZ8dHsln4yznHACQAnj/KkfAs+XbxfV0dXY5Hibf/IZkKhIQIkujyDvj3StYgM6vrpcX7y9Xi9koIsddnztyXKQA1ltEQNcpFk4TwGar5dXNxep88San5N+FDxOWEAbgjLHO9XwEZDT5Xfbd2eWy+N4JQHIw0YMDDplPIx59cZELanVdF9I5723PPqA+sTGfxbiwaDY/qb+auFq0b5PZm/GbbBTFR2Mkw7E01hlZN7zDIZwiAFv4Ef64HM5ndvAX82NLDMPz0bvz+cXo7fDNuEgpAAAbKVnnWTaQ2lrbfximg8mI6rtPvzTeA+LjQ9tWWiNhjFJKAQCIkcY5a6SUxvUvYDIrEr+7X9dfzFI7zjkhSCiPGAEAQpxqm6aVxhjTu4CoGGe03Xyqv54uGgqERkKImLPjZ5pGGmOkbJTFvhORSAWzdSufpTm1H7ZtXaZCCMEJAETZIBOcMS5i5XoWQGKG6I3Uzx/Kx32WDqSx1nIOAEAJ4SLNk4ieXmTpacvQc0a81C8+rBttnVFN05qjxalIREQJUMpIzwJIzBCBAL5sTXTbNMp4fGrIKCJSFouoS4090QLGE4LWvBDgpUMCBJ11/vgDiyNOwPsOjc6JAijnxCNnL5czht5aB5Qc92PorUNkrH8LeKs9peBfRhci8DiOKXl67B1QRsGbDqn4RAGAjKKn/OXyOE1jBpRw/sXtvVFG+2+dpQ8npMYi+2Z/HnPO0zRLxZPTW629B/TW+L4FoPJIKEvj5w+zohjlRSKiJ2XowTkpW6ld7z4AzmgXDfLouQHORlme5YPBQET0GBWyblrjLHaohqcKULUFJgZn2T970aKYjGfTyThLnuLetMZo3bS10qc3pqfWAlRNK/KIuY166siml/PL6XwyGg9ycfwbuq3LsqqUsa5/AVCS1L0vLyu+bgGYK6bz1XA1vphOpln6tH95KJtaNU3T9tySUU+v8eLt9exykNa3mz/BpzlNF3yZXIxG03T4JfHWVX0oHw6HShrfswCx+pD8Pv1+Nr/GSIna1xtZCV+k8ZClX7Oe3m522/2happON8RTBFj7t/rDn5esUdV5kUAOxflT2nnmwvp+t93v9g+7slJd2vLTsrapiVFWomckYuTrreRZxbH3d5vbzd3n7b6qte9dAPiHFqgnVmtLOfvXWmfWtx/Xt9v73eGhbl7jagagH02jjCNIHSPfZA//+PHnXz9u7jbbbVl2vKCfLAB1ZSkY0xoD9EW9tfXtT7c///r39f3msK/bjgOCDgMK+UtVbUk10MKaM3J80fK2XO8Ot81dtT087ppSm277dxzRMH41Ka5my8l1MkEhHe7otmrv9VruqmovS9UpAP7zKdmCFbN4ad5VQ+n8gTxgqZpKPRppX3tI9XVOBgCFT9Mot0UrGq+lb5zqOBvpZVBJvfCEILXgACEQCAQCgUAgEAgEAoFAIBAIBAL/l/wDz9G4aWkRJMcAAAAASUVORK5CYII="
  },
  {
    "id": "SP-02",
    "name": "Gyronautilus purpurea",
    "archetype": "CHIRAL SPINNER",
    "note": "Counter-rotating violet vortex whose sweeping chiral arms curl endlessly around an incandescent central eye.",
    "isGlider": false,
    "palette": {
      "accent": "#da7cec",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          36,
          16,
          68
        ],
        [
          114,
          52,
          176
        ],
        [
          218,
          124,
          236
        ],
        [
          255,
          236,
          252
        ]
      ]
    },
    "genome": {
      "R": 29.9273,
      "k": 3,
      "betas": [
        0.886045,
        0.361453,
        1.0
      ],
      "centers": [
        0.320936,
        0.527658,
        0.718138
      ],
      "widths": [
        0.06,
        0.106059,
        0.091183
      ],
      "mu": 0.242996,
      "sigma": 0.040804
    },
    "metrics": {
      "speed": 0.039,
      "omegaDeg": 1.97,
      "osc": 0.016,
      "symmetry": "C2",
      "rg": 20.9
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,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"
  },
  {
    "id": "SP-03",
    "name": "Pentacora smaragdina",
    "archetype": "PULSING RADIATE",
    "note": "Thick bioluminescent emerald annulus cradling a breathing five-pointed stellar nucleus; readily hosts endosymbionts.",
    "isGlider": false,
    "palette": {
      "accent": "#7ce29e",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          10,
          44,
          36
        ],
        [
          28,
          134,
          98
        ],
        [
          124,
          226,
          158
        ],
        [
          244,
          255,
          222
        ]
      ]
    },
    "genome": {
      "R": 24.4389,
      "k": 3,
      "betas": [
        1.0,
        0.36443,
        0.908042
      ],
      "centers": [
        0.134613,
        0.486802,
        0.636797
      ],
      "widths": [
        0.108219,
        0.08929,
        0.083531
      ],
      "mu": 0.442343,
      "sigma": 0.083158
    },
    "metrics": {
      "speed": 0.003,
      "omegaDeg": 0.0,
      "osc": 0.041,
      "symmetry": "Radial",
      "rg": 26.3
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAAAAADmVT4XAAAE9ElEQVR42u1YfWxURRCfo+3dWSiWAy6ttjbSUqQlp+CZEqoFU5W0hVgSY9FEG4KRiI3QNMZQIgmJUaMVSYsfoTaBSCDGqBGjgiKa0Ji0oX6hiKUQpIEW2pP2sGd7vev6x7vrzey9dx/svvMP9/fP3b6Z3fm9ebOzswOgoKCgoKCgoKCgoKCg8H+HRXiFbKfVe/G/om93bf5klDHGupvmptr2DNvcknVvnGfTOLI6hZ8gPcvhzF+84iH6lL21/2Rq3n7OUWaEDpf55kv+ZrFwtsJk+8+yeHjfVPsvsfj43UT7bSwR/Gaa/Q9ZYvjAHPP3n2KJ4hkTzFs7AixxlEq3v6mfJQPpgdg+xZLDe3JT8aH1BoKJs2cuem23lpbcxEsad0t8/z0Gr/nLZltYpeEPXrhanv0Nutl3j53LUUEqv3qLLPs39+iYP/50lNOrOZ4dsgi8wgfgN29vf7LMHq1YNkH1Vsqxf1cvWbWn4d4iZ1a6rupaU46lDrLoxqLMGLpvUgbzZNivH8BL3mmPre0lBCplEOjEK+bS0qyg2MFpbyQEWiXYPzCJFiyisryK6nLey/QbxC9u4ynsrEHh9mMfPZ4cDkf2bN5hkqvicwsMtdPdFa6sy11HB6hX+qVefD4jiZeIcprHtcdjVuNv8JwoARLUD2DJXiRoBwAIJ0Y3nvKXoP1yo4gq5HJjocO1tlwTFeDn44JB+DgeDKH/33GKfZuWL1q2DAAAfMdwnM4XI3A3HqAipy2P13y5KidTywn+0zgIXxUjQO68lyJ/l4bXt1jCcV47//oIAAAEyTZYLEaAJJLB6X87Fmo7zoJfMm/ogkbgKp7kFCPg042Bevc8AIDWkEu2TQIAQPG1YQAACFwZRpMybfIIeEO/u+tcMwAAtkxHmuaBMW0UGOxCk9KyhQgE8OBE6HCoXapfa4UIMEIgGIjTaogtzsCDNM2ntXaLPu2wh0Z+wKw8Qh4gJ02tlmdmphlMGp2u1NHDK0JBmEa24WMAANA7Gjdg8DboFSIwhxDQkk+w5defuJcLbVZ/ePwPCoFuoaOggCb8UECX5S8gZ0NI+nwksCJTBhcKEbidEqiIOnNxFRoR2iJT4pYnsXeBz0O+QQ6KTi+fKXei5BP5e1qwJfAt8cDPSOTmzuMeJIv0Maa2CtYDO4xLzOVEEqxBgR157KsSJOCOUePmPYGdg4LtMIrBIkEClhZC4DDdwrNyC0tbNclBdACjCWeEbwW3nScM9K5FuxhjXtQ29iP9E+L3kgcJgdcyojVWHPF8X2Vwkzwk4Wa0nTBwRRf6lkJ8dajH2v5mGXdDGoc5sZUfJj2Ky0tkEFhECDRZY+k+dYkoH5PTH6AueNRYcUkLvZyP1MkhUE8ZPGKkt/5Lqjj1taweEZd1P9X9CrYXz3F6/dK6dFFN2sroMuK+j7gmHRuT2KeMbtKtyyIKq/Z6eI0pmY3ig3p9yjWaG5yVDe90+6PFWVJb1SeNWtL+cYMmdiPIRXeSvfJBkI2PJ5MiUCOdALzQl4T9L8AEFO8fTpjAKjAFdZ3BxOxvA5Mw+92RROy/bgXTsPVCXPNDjRlgIqq7Ypsf2HUPmIvcA9eNzX+1pQTMx4ZOn671ifY1syA1uGPfqWt8YvK2rYTUw930uZcxxiaON7tv8OYhTiI/d+ak508fKCgoKCgoKCgoKCgoKCjcGP4Fvmi3RUsN4cYAAAAASUVORK5CYII="
  },
  {
    "id": "SP-04",
    "name": "Heliorota quinaria",
    "archetype": "STELLATE FORM",
    "note": "Five-fold solar radiolarian bearing five peripheral circular pods in exact pentagonal symmetry around a hollow crown.",
    "isGlider": false,
    "palette": {
      "accent": "#f2ae50",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          52,
          22,
          10
        ],
        [
          170,
          76,
          22
        ],
        [
          242,
          174,
          80
        ],
        [
          255,
          246,
          216
        ]
      ]
    },
    "genome": {
      "R": 26.7117,
      "k": 3,
      "betas": [
        0.746698,
        0.238148,
        1.0
      ],
      "centers": [
        0.12,
        0.430988,
        0.864401
      ],
      "widths": [
        0.077736,
        0.104593,
        0.107346
      ],
      "mu": 0.257344,
      "sigma": 0.030648
    },
    "metrics": {
      "speed": 0.0,
      "omegaDeg": 0.0,
      "osc": 0.002,
      "symmetry": "C5",
      "rg": 16.0
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAAAAADmVT4XAAABoElEQVR42u2YvUoEMRSFzx0GRBArC0vFXhBsbWxsFcTSVxEL30EbX8EX2Iew1FIEwdZthEWPxTq7O5mdYjPJnV09XzOEkNyb+zsJIIQQQgghhBBCCCGEEP8dS7AHu+xUpJJffXpQYKKI9eMCdtus6DsIV06BEUm2eMBDAZYAwPtk8heMG9bXlaPuAV12j31HF3AJs2B05pkyDAgmbrMHIduX0qUSWrvqFhsji8XAVbvpLJjP1YwYruNkwCgnFHEKjz9bDauTuS0wE25TWZvD+MYcVwcu68OPDiUrInM4J+abSWBZLQAAeAEAM3usZJ86l+IdAOcADqrTf/fQCx5mB9vOChDAF4DryuX7fh0pbE03zV6VuSXW5b01m2XulgwAu6E0DwX2fvd/atijkn+y9swi8/FrJ7wg74Lg8PkhsXmT5piGnDP+zFwHDts1GBt/3fefcLJ4Y9jDxSTZPSFhxlh+BaYiXs3suI/bfFAFatX/3U2DQctlydFx6Z6I/sAbkS1PGq6oAgneitlppyLRGY4MQgghhBBCCCGEEEIIEccPDHv0ZaIteb0AAAAASUVORK5CYII="
  },
  {
    "id": "SP-05",
    "name": "Ovocymba azurea",
    "archetype": "UNDULATING SWIMMER",
    "note": "Hollow sapphire ring-swimmer that flexes and elongates as it glides; 90\u00b0 collisions fuse pairs into a 3-chambered super-glider.",
    "isGlider": true,
    "palette": {
      "accent": "#6ec4ff",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          12,
          30,
          72
        ],
        [
          38,
          104,
          206
        ],
        [
          110,
          196,
          255
        ],
        [
          232,
          252,
          255
        ]
      ]
    },
    "genome": {
      "R": 29.1092,
      "k": 3,
      "betas": [
        0.651928,
        0.05,
        1.0
      ],
      "centers": [
        0.12,
        0.713713,
        0.745943
      ],
      "widths": [
        0.130929,
        0.083125,
        0.14178
      ],
      "mu": 0.197529,
      "sigma": 0.026769
    },
    "metrics": {
      "speed": 0.61,
      "omegaDeg": 0.0,
      "osc": 0.259,
      "symmetry": "Radial",
      "rg": 17.8
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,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"
  },
  {
    "id": "SP-06",
    "name": "Cochleospira corallina",
    "archetype": "SPIRAL VORTEX",
    "note": "Coral-rose logarithmic spiral coil whose incandescent inner crest sweeps endlessly around a sweeping nautilus crescent.",
    "isGlider": false,
    "palette": {
      "accent": "#f47c8a",
      "stops": [
        0.0,
        0.14,
        0.42,
        0.76,
        1.0
      ],
      "colors": [
        [
          5,
          8,
          15
        ],
        [
          56,
          14,
          28
        ],
        [
          172,
          44,
          78
        ],
        [
          244,
          124,
          138
        ],
        [
          255,
          238,
          240
        ]
      ]
    },
    "genome": {
      "R": 30.1696,
      "k": 3,
      "betas": [
        0.987625,
        0.373767,
        1.0
      ],
      "centers": [
        0.188573,
        0.57305,
        0.660805
      ],
      "widths": [
        0.060639,
        0.078452,
        0.114672
      ],
      "mu": 0.23304,
      "sigma": 0.035575
    },
    "metrics": {
      "speed": 0.005,
      "omegaDeg": 0.33,
      "osc": 0.0,
      "symmetry": "C2",
      "rg": 20.7
    },
    "seedSize": 128,
    "seedPng": "data:image/png;base64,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"
  }
];
