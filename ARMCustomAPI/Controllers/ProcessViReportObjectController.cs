using ARMCustomAPI.Models;
using ARMCustomAPI.Services;
using ClosedXML.Excel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System.Data;
using Path = System.IO.Path;

namespace ARMCustomAPI.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ProcessViReportObjectController : ControllerBase
    {
        private readonly ILogger<ProcessViReportObjectController> _logger;
        private readonly IConfiguration _configuration;
        private readonly SDxWebAPIService _SDxWebAPIService;
        
        private readonly string DIRECTORY_NAME_PROCESSING = "Processing";
        private readonly string DIRECTORY_NAME_PROCESSED = "Processed";
        private readonly string DIRECTORY_NAME_FAILED = "Failed";

        private List<ViObjectDef> viObjectSettings = new List<ViObjectDef>();
        private int currentVIObjectIndex = 0;

        public ProcessViReportObjectController(ILogger<ProcessViReportObjectController> logger, IConfiguration configuration, SDxWebAPIService SDxWebAPIService)
        {
            _logger = logger;
            _configuration = configuration;
            _SDxWebAPIService = SDxWebAPIService;
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult> ProcessFiles()
        {
            try
            {
                _logger.LogInformation("✅ Start");

                MoveFilesToProcessingDirectory();

                List<string> fileList = GetFilesFromDirectory(DIRECTORY_NAME_PROCESSING);
                if (fileList == null || fileList.Count == 0) 
                {
                    _logger.LogInformation(" 🟢 Nothing to process.");
                    return Ok(new { message = "Nothing to process." });
                }
                else
                {
                    // init
                    GetVIObjectSettings();
                    SetColumnSetList();
                    
                    foreach (string fileName in fileList)
                    {                        
                        if (IsValidPackageName(fileName))
                        {
                            ProcessFileInProcessingDirectory(fileName);
                        }    
                    }
                }

                _logger.LogInformation("✅ Completed");
                return Ok(new { message = "Completed" });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = $"Internal server error: {ex.Message}" });
            }
        }

        private void GetVIObjectSettings()
        {
            viObjectSettings = _configuration.GetSection("ProcessViReportObject:viObjectDefs").Get<List<ViObjectDef>>();
        }

        private List<string> GetFilesFromDirectory(string directoryName)
        {
            _logger.LogInformation("🔵 GetFilesFromDirectory Called.");

            try
            {
                // string directoryPath = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], directoryName);
                // 2025-10-21 UPDATE
                string basePath = _configuration["ProcessViReportObject:InputFileDirectory"];

                string directoryPath;
                if (string.IsNullOrWhiteSpace(directoryName))
                {
                    // directoryName이 없으면 그냥 basePath만 사용
                    directoryPath = basePath;
                }
                else
                {
                    directoryPath = Path.Combine(basePath, directoryName);
                }
                _logger.LogInformation($" 🟢 GetFilesFromDirectory: {directoryPath}.");
                //

                if (!Directory.Exists(directoryPath))
                {
                    return new List<string>();
                    _logger.LogInformation($" 🟢 GetFilesFromDirectory: Directory does not exist.");
                }

                List<string> files = Directory.GetFiles(directoryPath)
                                               .Select(file => Path.GetFileName(file))
                                               .Where(file => file?.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase) == true)
                                               .ToList();

                _logger.LogInformation($" 🟢 {files.Count} file(s) found from {directoryPath}.");

                files.Sort();
                return files;
            }
            catch (Exception ex)
            {
                return new List<string>();
            }
        }

        private void ProcessFileInProcessingDirectory(string fileName)
        {
            _logger.LogInformation("🔵 ProcessFileInProcessingDirectory Called.");
            string sourceFilePath = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], DIRECTORY_NAME_PROCESSING, fileName);

            var headerRow = ReadHeaderRow(sourceFilePath);
            var dataRows = ReadDataRow(sourceFilePath);

            ProcessExcelFile(sourceFilePath, headerRow, dataRows);
        }

        private void MoveFilesToProcessingDirectory()
        {
            _logger.LogInformation("🔵 MoveFilesToProcessingDirectory Called.");
            List<string> fileList = GetFilesFromDirectory("");

            if (fileList == null || fileList.Count == 0)
            {
                _logger.LogInformation(" 🟢 Nothing to move.");
            }
            else
            {
                foreach (string fileName in fileList)
                {
                    string sourceFilePath = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], fileName);

                    string destinationDirectory = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], DIRECTORY_NAME_PROCESSING);
                    string destinationFilePath = Path.Combine(destinationDirectory, fileName);

                    if (System.IO.File.Exists(sourceFilePath))
                    {
                        try
                        {
                            if (!Directory.Exists(destinationDirectory))
                            {
                                Directory.CreateDirectory(destinationDirectory);
                                _logger.LogInformation($" 🟢 Directory '{destinationDirectory}' created.");
                            }

                            System.IO.File.Move(sourceFilePath, destinationFilePath);
                            _logger.LogInformation($" 🟢 File '{fileName}' moved to '{destinationDirectory}'.");
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine($"Error moving file: {ex.Message}");
                        }
                    }
                    else
                    {
                        Console.WriteLine($"File '{fileName}' not found.");
                    }
                }                
            }            
        }

        private void ProcessExcelFile(string filePath, List<string> headerRow, List<List<string>> dataRows)
        {
            _logger.LogInformation("🔵 ProcessExcelFile Called.");

            if (!isExcelFileValid(headerRow, dataRows))
            {
                _logger.LogError($" 🔴 {filePath} is not valid.");
                return;
            }

            _logger.LogInformation($" 🟢 {filePath} is valid, start processing, {viObjectSettings[currentVIObjectIndex].objectName}");

            int successRowCount = 0;
            int failedRowCount = 0;
            List<List<string>> successRows = new List<List<string>>();
            List<List<string>> failedRows = new List<List<string>>();

            List<Dictionary<string, string>> existingTagObjectChunkList = new List<Dictionary<string, string>>();

            List<Dictionary<string, string>> columnItems = viObjectSettings[currentVIObjectIndex].columnItems;
            string classDefName = viObjectSettings[currentVIObjectIndex].classDefName;
            bool allowUpdate = viObjectSettings[currentVIObjectIndex].allowUpdate;
            string interfaceDefName = $"I{classDefName}";
            string namePropertyDef = viObjectSettings[currentVIObjectIndex].namePropertyDef;
            string namePropertyNameInRow = GetHeaderNameByPropertyUID(columnItems, namePropertyDef);
            int namePropertyIndex = headerRow.FindIndex(x => x == namePropertyNameInRow);
            List<RelDefCreation> relDefCreationList = viObjectSettings[currentVIObjectIndex].relDefCreationList;
            List<NestedProperty> nestedPropertyList = viObjectSettings[currentVIObjectIndex].nestedPropertyList;
            List<VIReportSettings> viReportSettings = viObjectSettings[currentVIObjectIndex].viReportSettings;
            /*
             * START PROCESSING...
             */
            for (int i = 0; i < dataRows.Count; i++)
            {
                _logger.LogInformation($" 🟢 Start index: {i} / {dataRows[i][namePropertyIndex]}");
                string viObjectOBID = "";

                // Get tag list for every 100 tags to check tag existence in SDx
                if (allowUpdate && (i % 100 == 0))
                {
                    List<string> objectNamesInRange = new List<string>();
                    int startIndex = i;
                    int endIndex = Math.Min(i + 99, dataRows.Count - 1);

                    for (int j = startIndex; j <= endIndex; j++)
                    {
                        objectNamesInRange.Add(dataRows[j][namePropertyIndex]);
                    }

                    var response = _SDxWebAPIService.GetObjects(interfaceDefName, namePropertyDef, objectNamesInRange, 0);

                    if (response.IsSuccessStatusCode)
                    {
                        var responseContent = response.Content.ReadAsStringAsync().Result;
                        JObject jsonResponse = JObject.Parse(responseContent);
                        existingTagObjectChunkList = jsonResponse["value"].ToObject<List<Dictionary<string, string>>>();
                    }
                    else
                    {
                        _logger.LogError($" 🔴 API Call 'GetObjects' Failed | Status Code: {response.StatusCode} | Reason: {response.ReasonPhrase}");
                    }
                }

                // 1. Create or update VI object
                bool exists = existingTagObjectChunkList.Select(x => x["Name"].ToString()).Contains(dataRows[i][namePropertyIndex]);
                if (exists)
                {
                    // Update
                    string? existingTagOBID = existingTagObjectChunkList
                        .Where(x => x["Name"]?.ToString() == dataRows[i][namePropertyIndex].ToString())
                        .Select(x => x["OBID"]?.ToString())
                        .FirstOrDefault();
                    var jsonString = jsonBodyForVIObjectUpdate(columnItems, headerRow, dataRows[i]);
                    var response = _SDxWebAPIService.UpdateObject(existingTagOBID, jsonString);
                    if (response.IsSuccessStatusCode)
                    {
                        viObjectOBID = existingTagOBID;
                        _logger.LogInformation($" 🟢 {i}/{dataRows.Count - 1} Object updated: {dataRows[i][namePropertyIndex]}");
                    }
                    else
                    {
                        failedRowCount++;
                        failedRows.Add(dataRows[i]);
                        _logger.LogError($" 🔴 API Call 'UpdateObject' Failed | Status Code: {response.StatusCode} | Reason: {response.ReasonPhrase}");
                        continue;
                    }
                }
                else
                {
                    // Create
                    var jsonString = jsonBodyForVIObjectCreation(columnItems, headerRow, dataRows[i], namePropertyIndex);
                    var response = _SDxWebAPIService.CreateObject(jsonString);
                    if (response.IsSuccessStatusCode)
                    {
                        var responseContent = response.Content.ReadAsStringAsync().Result;
                        JObject jsonResponse = JObject.Parse(responseContent);
                        viObjectOBID = jsonResponse["OBID"].ToString();
                        _logger.LogInformation($" 🟢 {i}/{dataRows.Count - 1} Object created: {dataRows[i][namePropertyIndex]}");
                    }
                    else
                    {
                        failedRowCount++;
                        failedRows.Add(dataRows[i]);
                        _logger.LogError($" 🔴 API Call 'CreateObject' Failed | Status Code: {response.StatusCode} | Reason: {response.ReasonPhrase}");
                        continue;                        
                    }
                }

                // Do not create Relationships if there's no relDefs defined
                if (relDefCreationList.Count == 0)
                {
                    successRowCount++;
                    successRows.Add(dataRows[i]);
                    continue;
                }

                // 2. Create relationships                
                List<CreateRelUIDList> tagOBIDListToRelate = new List<CreateRelUIDList>();

                for (int j = 0; j < relDefCreationList.Count; j++)
                {
                    // Get target VI object OBID 
                    string targetVIObjectOBID = string.Empty;
                    List<string> tagOBIDList = new List<string>();

                    string viObjectRelClassDefName = relDefCreationList[j].viObjectClassDefName;
                    string viObjectNamePropertyValue = dataRows[i][namePropertyIndex];

                    if (classDefName == viObjectRelClassDefName)
                    {
                        targetVIObjectOBID = viObjectOBID;
                    }
                    else
                    {
                        string viObjectRelInterfaceName = $"I{viObjectRelClassDefName}";

                        var response =_SDxWebAPIService.GetObject(viObjectRelInterfaceName, "Name", viObjectNamePropertyValue, 0);
                        if (response.IsSuccessStatusCode)
                        {
                            var responseContent = response.Content.ReadAsStringAsync().Result;
                            JObject jsonResponse = JObject.Parse(responseContent);

                            if (jsonResponse["value"].FirstOrDefault() != null)
                            {
                                targetVIObjectOBID = jsonResponse["value"].FirstOrDefault()["OBID"].ToString();
                            }             
                            else
                            {
                                continue;
                            }
                        }                   
                    }

                    // Get tag obid list to relate by relDefs
                    string tagPropertyUID = relDefCreationList[j].tagPropertyUID;
                    string viObjectPropertyNameForTagValue = relDefCreationList[j].viObjectPropertyNameForTagValue;
                    int viObjectPropertyNameForTagValueIndex = headerRow.FindIndex(x => x == GetHeaderNameByPropertyUID(columnItems, viObjectPropertyNameForTagValue));
                    string tagPropertyValue = dataRows[i][viObjectPropertyNameForTagValueIndex];

                    if (nestedPropertyList.Count > 0 && tagPropertyUID == "")
                    {
                        int idx = nestedPropertyList.FindIndex(element => element.viObjectPropertyNameForTagValue == viObjectPropertyNameForTagValue);
                        if (idx > -1)
                        {
                            int idx2 = nestedPropertyList.FindIndex(element2 => element2.excelValue == tagPropertyValue);
                            if (idx2 > -1)
                            {
                                tagPropertyUID = nestedPropertyList[idx2].tagPropertyUID;
                                string tagPropertyName = nestedPropertyList[idx2].viObjectPropertyNameForTagValueNew;
                                int tagPropertyNameIndex = headerRow.FindIndex(x => x == GetHeaderNameByPropertyUID(columnItems, tagPropertyName));
                                tagPropertyValue = dataRows[i][tagPropertyNameIndex];
                            }
                        }
                    }

                    if (!string.IsNullOrEmpty(tagPropertyValue))
                    {
                        var response = _SDxWebAPIService.GetObject("IFDWTag", tagPropertyUID, tagPropertyValue, 0);
                        if (response.IsSuccessStatusCode)
                        {
                            var responseContent = response.Content.ReadAsStringAsync().Result;
                            JObject jsonResponse = JObject.Parse(responseContent);
                            var result = jsonResponse["value"];

                            // @odata.count 체크
                            if (jsonResponse.ContainsKey("@odata.count") && jsonResponse["@odata.count"].Type == JTokenType.Integer)
                            {
                                int odataCount = (int)jsonResponse["@odata.count"];

                                if (odataCount > 0)
                                {
                                    tagOBIDList.AddRange(result.Select(x => x["OBID"].ToString()));
                                }
                                
                                if (odataCount > 1000)
                                {
                                    int apiCallCount = (int)Math.Ceiling((double)(odataCount - 1000) / 1000);

                                    for (int k = 0; k < apiCallCount; k++)
                                    {
                                        int skipCount = (k + 1) * 1000;
                                        var responseAdditionalCall = _SDxWebAPIService.GetObject("IFDWTag", tagPropertyUID, tagPropertyValue, skipCount);

                                        if (responseAdditionalCall.IsSuccessStatusCode)
                                        {
                                            var responseContentAdditionalCall = responseAdditionalCall.Content.ReadAsStringAsync().Result;
                                            JObject jsonResponseAdditionalCall = JObject.Parse(responseContentAdditionalCall);
                                            var resultAdditionalCall = jsonResponseAdditionalCall["value"];

                                            // @odata.count 체크
                                            if (jsonResponseAdditionalCall.ContainsKey("@odata.count") && jsonResponseAdditionalCall["@odata.count"].Type == JTokenType.Integer)
                                            {
                                                int additionalOdataCount = (int)jsonResponseAdditionalCall["@odata.count"];

                                                if (additionalOdataCount > 0)
                                                {
                                                    tagOBIDList.AddRange(resultAdditionalCall.Select(x => x["OBID"].ToString()));
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                        //if (response.IsSuccessStatusCode)
                        //{
                        //    var responseContent = response.Content.ReadAsStringAsync().Result;
                        //    JObject jsonResponse = JObject.Parse(responseContent);
                        //    var result = jsonResponse["value"];

                        //    if ((int)jsonResponse["@odata.count"] > 0 && (int)jsonResponse["@odata.count"] <= 1000)
                        //    {
                        //        tagOBIDList.AddRange(result.Select(x => x["OBID"].ToString()));
                        //    }
                        //    else if ((int)jsonResponse["@odata.count"] > 1000)
                        //    {
                        //        int apiCallCount = (int)Math.Ceiling((double)((int)result["@odata.count"] - 1000) / 1000);

                        //        for (int k = 0; k < apiCallCount; k++)
                        //        {
                        //            int skipCount = (k + 1) * 1000;
                        //            var responseAdditionalCall = _SDxWebAPIService.GetObject("IFDWTag", tagPropertyUID, tagPropertyValue, skipCount);

                        //            if (responseAdditionalCall.IsSuccessStatusCode)
                        //            {
                        //                var responseContentAdditionalCall = responseAdditionalCall.Content.ReadAsStringAsync().Result;
                        //                JObject jsonResponseAdditionalCall = JObject.Parse(responseContentAdditionalCall);
                        //                var resultAdditionalCall = jsonResponseAdditionalCall["value"];

                        //                if ((int)jsonResponseAdditionalCall["@odata.count"] > 0)
                        //                {
                        //                    tagOBIDList.AddRange(resultAdditionalCall.Select(x => x["OBID"].ToString()));
                        //                }
                        //            }

                        //        }
                        //    }
                        //}
                    }
                    tagOBIDListToRelate.Add(new CreateRelUIDList
                    {
                        reldef = relDefCreationList[j].relDef,
                        viObjectOBID = targetVIObjectOBID,
                        tagOBIDList = tagOBIDList
                    });                
                }

                // Create relationships
                int totalTagOBIDCount = tagOBIDListToRelate.Sum(item => item.tagOBIDList.Count);
                _logger.LogInformation($" 🟢 {i}/{dataRows.Count - 1} Rel found: {totalTagOBIDCount} / {dataRows[i][namePropertyIndex]}");
                if (totalTagOBIDCount > 0)
                {
                    bool hasFailure = false;

                    try
                    {
                        for (int j = 0; j < tagOBIDListToRelate.Count; j++)
                        {
                            CreateRelUIDList currentRelRow = tagOBIDListToRelate[j];
                            string relDef = currentRelRow.reldef;
                            string relViObjectOBID = currentRelRow.viObjectOBID;
                            List<string> relTagOBIDList = currentRelRow.tagOBIDList;

                            var response = _SDxWebAPIService.CreateRelationship(relDef, relViObjectOBID, relTagOBIDList);

                            if (!response.IsSuccessStatusCode)
                            {
                                failedRowCount++;
                                failedRows.Add(dataRows[i]);                               
                                hasFailure = true;
                                _logger.LogWarning($"❌ Relationship creation failed for {relDef} / {relViObjectOBID}");
                            }
                            else
                            {
                                _logger.LogInformation($"  🟢 Rel created {tagOBIDListToRelate.Count - 1}: {relDef} / {relViObjectOBID}");
                            }

                            // ADDED
                            //if (viReportSettings.Count > 0)
                            //{
                            //    string viReportPropertyName = viReportSettings[0].tagPropertyName;
                            //    int rowViPropertyIndex = headerRow.FindIndex(x => x == GetHeaderNameByPropertyUID(columnItems, viReportSettings[0].propertyName));
                            //    string viReportPropertyProperty = dataRows[i][rowViPropertyIndex];

                            //    foreach (var tagOBID in relTagOBIDList)
                            //    {
                            //        var responseTagUpdate = _SDxWebAPIService.UpdateTagProperty(tagOBID, viReportPropertyName, viReportPropertyProperty);

                            //        if (!responseTagUpdate.IsSuccessStatusCode)
                            //        {
                            //            _logger.LogWarning($"❌ Tag update failed for {tagOBID} / {viReportPropertyName} / {viReportPropertyProperty}");
                            //        }
                            //        else
                            //        {
                            //            _logger.LogInformation($"  🟢 Tag updated: {tagOBID} / {viReportPropertyName} / {viReportPropertyProperty}");
                            //        }
                            //    }
                            //    //const int BATCH_SIZE = 1000;
                            //    //var totalOBIDs = relTagOBIDList;

                            //    //// 총 몇 개의 배치를 보낼지 계산
                            //    //int numBatches = (int)Math.Ceiling((double)totalOBIDs.Count / BATCH_SIZE);

                            //    //// 각 배치에 대해 반복
                            //    //for (int batchIndex = 0; batchIndex < numBatches; batchIndex++)
                            //    //{
                            //    //    int startIndex = batchIndex * BATCH_SIZE;
                            //    //    int currentBatchSize = Math.Min(BATCH_SIZE, totalOBIDs.Count - startIndex);

                            //    //    List<string> currentBatchOBIDs = totalOBIDs.GetRange(startIndex, currentBatchSize);
                            //    //    try
                            //    //    {
                            //    //        var responseTagUpdate = _SDxWebAPIService.UpdateTagPropertyByBatch(currentBatchOBIDs, viReportPropertyName, viReportPropertyProperty);

                            //    //        if (!responseTagUpdate.IsSuccessStatusCode)
                            //    //        {
                            //    //            _logger.LogWarning($"❌ Batch update failed for chunk starting with {currentBatchOBIDs[0]} (Batch {batchIndex + 1}/{numBatches}). Status: {responseTagUpdate.StatusCode}");
                            //    //        }
                            //    //        else
                            //    //        {
                            //    //            _logger.LogInformation($"🟢 Batch updated successfully for {currentBatchOBIDs.Count} items (Batch {batchIndex + 1}/{numBatches}).");
                            //    //        }
                            //    //    }
                            //    //    catch (Exception ex)
                            //    //    {
                            //    //        _logger.LogError(ex, $"🚨 An error occurred during batch update for chunk starting with {currentBatchOBIDs[0]} (Batch {batchIndex + 1}/{numBatches}).");
                            //    //    }
                            //    //}
                            //}
                        }

                        if (!hasFailure)
                        {
                            successRowCount++;
                            successRows.Add(dataRows[i]);
                        }
                    }
                    catch (Exception ex)
                    {
                        failedRowCount++;
                        failedRows.Add(dataRows[i]);
                    }
                }
                else
                {
                    successRowCount++;
                    successRows.Add(dataRows[i]);
                }
            }

            _logger.LogInformation($" 🟢 total row count: {successRowCount + failedRowCount}");
            _logger.LogInformation($" 🟢 success: {successRowCount}");
            _logger.LogInformation($" 🟢 failed: {failedRowCount}");

            if (successRowCount > 0)
            {
                string resultExcelFilePath = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], DIRECTORY_NAME_PROCESSED, "Success_" + Path.GetFileName(filePath));
                CreateResultExcelFile(resultExcelFilePath, headerRow, dataRows);
            }


            if (failedRowCount > 0)
            {
                string resultExcelFilePath = Path.Combine(_configuration["ProcessViReportObject:InputFileDirectory"], DIRECTORY_NAME_FAILED, Path.GetFileName(filePath));
                CreateResultExcelFile(resultExcelFilePath, headerRow, dataRows);
            }

            DeleteFile(filePath);
        }

        private string jsonBodyForVIObjectCreation(List<Dictionary<string, string>> columnItems, List<string> headerRow, List<string> dataRow, int nameIndex)
        {
            var newJsonObject = new Dictionary<string, object>();

            newJsonObject["Class"] = viObjectSettings[currentVIObjectIndex].classDefName;
            newJsonObject["Name"] = dataRow[nameIndex];

            // 기존 jsonObject의 모든 키-값 복사
            for (int i = 0; i < dataRow.Count; i++)
            {
                newJsonObject[GetPropertyUIDByHeaderName(columnItems, headerRow[i])] = dataRow[i];
            }

            return JsonConvert.SerializeObject(newJsonObject);
        }

        private string jsonBodyForVIObjectUpdate(List<Dictionary<string, string>> columnItems, List<string> headerRow, List<string> dataRow)
        {
            var newJsonObject = new Dictionary<string, object>();

            for (int i = 0; i < dataRow.Count; i++)
            {
                newJsonObject[GetPropertyUIDByHeaderName(columnItems, headerRow[i])] = dataRow[i];
            }

            return JsonConvert.SerializeObject(newJsonObject);
        }

        private List<string> ReadHeaderRow(string filePath)
        {
            _logger.LogInformation("🔵 ReadHeaderRow Called.");

            var headerRow = new List<string>();

            using var workbook = new XLWorkbook(filePath);
            var worksheet = workbook.Worksheet(1);
            var headerCells = worksheet.Row(1).CellsUsed();

            foreach (var cell in headerCells)
            {
                headerRow.Add(cell.GetValue<string>());
            }

            _logger.LogInformation($"🔵 {filePath}");
            _logger.LogInformation(" 🟢 Header Row: {Header}", string.Join(", ", headerRow));
            return headerRow;
        }

        private List<List<string>> ReadDataRow(string filePath)
        {
            _logger.LogInformation("🔵 ReadDataRow Called.");

            var dataRows = new List<List<string>>();

            using var workbook = new XLWorkbook(filePath);
            var worksheet = workbook.Worksheet(1);  
            var rows = worksheet.RowsUsed();
            var lastColumnIndex = rows.First().CellsUsed().Max(cell => cell.Address.ColumnNumber);

            foreach (var row in rows.Skip(1))
            {
                var rowData = new List<string>();
                for (int colIndex = 1; colIndex <= lastColumnIndex; colIndex++)
                {
                    rowData.Add(row.Cell(colIndex).Value.ToString() ?? "");
                }
                dataRows.Add(rowData);
            }

            _logger.LogInformation($" 🟢 {dataRows.Count} data row(s) found.");
            return dataRows;
        }

        private void CreateResultExcelFile(string filePath, List<string> headerRow, List<List<string>> dataRows)
        {
            _logger.LogInformation("🔵 CreateResultExcelFile Called.");

            try
            {
                using (var workbook = new XLWorkbook())
                {
                    var worksheet = workbook.AddWorksheet("Sheet1");

                    for (int col = 0; col < headerRow.Count; col++)
                    {
                        worksheet.Cell(1, col + 1).Value = headerRow[col];
                    }

                    for (int row = 0; row < dataRows.Count; row++)
                    {
                        for (int col = 0; col < dataRows[row].Count; col++)
                        {
                            worksheet.Cell(row + 2, col + 1).Value = dataRows[row][col];
                        }
                    }

                    workbook.SaveAs(filePath);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(" 🔴 An error occurred: {ex.Message}");
            }

            _logger.LogInformation($" 🟢 Excel file created successfully at {filePath}");
        }

        private void DeleteFile(string filePath)
        {
            _logger.LogInformation("🔵 DeleteFile Called.");
            try
            {
                if (System.IO.File.Exists(filePath))
                {
                    System.IO.File.Delete(filePath);
                    _logger.LogInformation($" 🟢 {filePath} has been deleted");
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(" 🔴 An error occurred: {ex.Message}");
            }
        }

        private bool IsValidPackageName(string fileName)
        {
            _logger.LogInformation("🔵 IsValidPackageName Called.");

            List<string> validPackages = _configuration.GetSection("ProcessViReportObject:ValidPackageNameList").Get<List<string>>();
 
            string packageName = fileName.Substring(0, 4);

            if (validPackages.Contains(packageName))
            {
                _SDxWebAPIService.SetConfig(packageName);
                _logger.LogInformation($" 🟢 SetConfig to {packageName}");
                return true;
            }     
            else
            {
                _logger.LogError($" 🔴 Invalid config: {packageName}");
            }
            return false;
        }

        private bool isExcelFileValid(List<string> headerRow, List<List<string>> dataRow)
        {
            _logger.LogInformation("🔵 isExcelFileValid Called.");
            if (headerRow == null || headerRow.Count == 0 || dataRow == null || dataRow.Count == 0)
            {
                return false;
            }

            for (int i = 0; i < viObjectSettings.Count; i++)
            {
                var columnItems = viObjectSettings[i].columnItems;

                if (columnItems != null)
                {
                    List<string> ciDescriptions = columnItems.Where(item => item.ContainsKey("CI_Description")).Select(item => item["CI_Description"].ToString()).ToList();

                    bool allMatch = headerRow.All(header => ciDescriptions.Contains(header));

                    if (allMatch)
                    {
                        currentVIObjectIndex = i;
                        return true;
                    }
                }
            }

            return false;
        }

        private string GetPropertyUIDByHeaderName(List<Dictionary<string, string>> columnItemList, string headerName)
        {
            var propertyUID = columnItemList.Where(item => item["CI_Description"].ToString() == headerName).Select(item => item["Name"].ToString()).ToList();

            return propertyUID.Count > 0 ? propertyUID[0] : "";
        }

        private string GetHeaderNameByPropertyUID(List<Dictionary<string, string>> columnItemList, string propertyUID)
        {
            var hedaerName = columnItemList.Where(item => item["Name"].ToString() == propertyUID).Select(item => item["CI_Description"].ToString()).ToList();

            return hedaerName.Count > 0 ? hedaerName[0] : "";
        }

        #region Implement SDx Web API Service
        private void SetColumnSetList()
        {
            for (int i = 0; i < viObjectSettings.Count; i++)
            {
                var response = _SDxWebAPIService.GetColumnSet(viObjectSettings[i].columnSetName);

                if (response.IsSuccessStatusCode)
                {
                    var responseContent = response.Content.ReadAsStringAsync().Result;
                    JObject jsonResponse = JObject.Parse(responseContent);
                    string columnSetOBID = jsonResponse["value"][0]["Id"].ToString();

                    var response2 = _SDxWebAPIService.GetSPFColumnSetColumnItem12(columnSetOBID);

                    if (response2.IsSuccessStatusCode)
                    {
                        var responseContent2 = response2.Content.ReadAsStringAsync().Result;
                        JObject jsonResponse2 = JObject.Parse(responseContent2);

                        var columnItems  = jsonResponse2["value"].Where(item => (string)item["UID"] != "CI_Name").ToList();
                        viObjectSettings[i].columnItems = columnItems.Select(item => item.ToObject<Dictionary<string, string>>()).ToList();
                    }
                    else
                    {
                        _logger.LogError($" 🔴 API Call 'GetColumnSet' Failed | Status Code: {response.StatusCode} | Reason: {response.ReasonPhrase}");
                    }
                    
                }
                else
                {
                    _logger.LogError($" 🔴 API Call 'GetColumnSet' Failed | Status Code: {response.StatusCode} | Reason: {response.ReasonPhrase}");
                }
            }       
        }
        #endregion
    }
}
