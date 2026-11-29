import os

train_dir = "dataset/training"
val_dir = "dataset/validation"
test_dir = "dataset/test"

def check_folder(folder_path):
    print(f"\nChecking {folder_path}...")
    if not os.path.exists(folder_path):
        print("Folder not found!")
        return
    for class_name in os.listdir(folder_path):
        class_path = os.path.join(folder_path, class_name)
        if os.path.isdir(class_path):
            num_images = len(os.listdir(class_path))
            print(f"Class '{class_name}': {num_images} images")

check_folder(train_dir)
check_folder(val_dir)
check_folder(test_dir)