import shutil


class WhichCliProbe:
    def __init__(self, executable: str) -> None:
        self.executable = executable

    def found(self) -> bool:
        return shutil.which(self.executable) is not None
