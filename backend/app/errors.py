class InputError(Exception):
    def __init__(self, message: str, *, code: str = "invalid_input", status: int = 422):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status = status
