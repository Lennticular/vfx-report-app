{ pkgs ? import <nixpkgs> {} }:

pkgs.mkShell {
    buildInputs = [
        (pkgs.python3.withPackages (ps: with ps; [
            fastapi
            uvicorn
            requests
            pydantic
        ]))
    ];

    shellHook = ''
        echo "Dev Env Start"
    '';
}