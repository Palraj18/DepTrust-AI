## Artifact Submission for "We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs"

Contents:

1. The top level of the folder contains a Python script (run_test.py) that will run a full experiment on one model to detect package hallucinations.
    - Prerequisites:
        1. The desired model to test stored in the "Models" folder. (We have included one model as a default)
        2. The prompt datasets that will be used to generate code samples in the "Data" folder. The data folder is already populated with the data used in our experiments, which include:
            - "LLM_AT.json": An LLM generated dataset that uses package descriptions to create diverse code samples, using the most popular packages of all-time.
            - "LLM_LY.json": An LLM generated dataset that uses package descriptions to create diverse code samples, using the most popular packages of 2023.
            - "SO_AT.json": A dataset of the most popular Stack Overflow questions of all-time for that particular coding language.
            - "SO_LY.json": A dataset of the most popular Stack Overflow questions from 2023 for that particular coding language.
            - These files are unique to the specific coding language being tested, either Python or Javascript
            - Each coding language folder also contains the master list of valid package names
    - "run_test.py" takes the model name as a command line input and runs an entire experiment (24-72 hours to run depending on model size). Ex: python run_test.py DeepSeek_1B --language Python
    - All other .py files in the main directory are utility modules needed to run the experiment
    - Results will be stored under the "Tests" folder. This folder is currently empty.
    - An "environment.yml" file is also provided that details the packages and dependencies needed to replicate the environment.
2. The "Plots" folder contains all data and code necessary to replicate the plots in the paper
3. The "Mitigation" folder contains the code and data necessary to run the experiments outlined in the mitigation section of the paper, including:
    1. "run_model_RAG.py": Runs the mitigation experiment implementing a local RAG database
    2. "run_model_SD.py": Runs the mitigation experiment implementing hallucination self-detection
    3. "run_model_combined.py" Runs the mitigation experiment with all mitigation measures (RAG, self-detection, and fine-tuning) in parallel
        - Note that the fine-tuning experiment can be completed using the original "run_test.py" file with the fine-tuned model in the "Models" folder.
    4. The "Data" folder contains the RAG database (in the /db folder) as well as the data used to generate the RAG database
    5. The "RAG_setup.py" file uses the data to build the RAG vector database using the Data folder.
    6. The "Fine_tuned" folder contains the fine-tuned and quantized models used for mitigation testing
4. As noted in the paper, we are not publicly releasing the results of out experiments due to the risk of misuse for hallucinated package names. All results can be made available upon request by reviewers or for research purposes. Available results include:
    - Full and complete results for each of the 30 package hallucination tests reported in the paper
    - Each results includes a detailed record of each step in the testing process to allow each output to be traced back to the original prompt.
    - A quick summary of results through 2 key files:
        1. "FINAL_RESULTS.csv" contains a simple table of results that presents the total number of valid and hallucinated packages detected
        2. "PACKAGE_NAMES.csv" contains the detailed package names for each prompt, sorted by valid and hallucinated for more detailed inspection of results
