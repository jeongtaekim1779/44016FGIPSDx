using ARMCustomAPI.Controllers;
using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace ARMCustomAPI.Services
{
    public class CompletenessDataService
    {
        private readonly ILogger<CompletenessDataService> _logger;
        private readonly ApplicationDbContext _dbContext;

        public CompletenessDataService(ILogger<CompletenessDataService> logger, ApplicationDbContext dbContext)
        {
            _logger = logger;
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshCompletenessDataAsync()
        {
            _dbContext.ChangeTracker.Clear();

            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllCompletenessDetailsDataAsync();
                await DeleteCompletenessSummaryDataAsync();
                await DeleteAllCompletenessPropertyDataAsync();
                await InsertDummyDataAsync();
                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_SUMMARY>> GetCompletenessSummary()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY
                .Where(x => x.SUMMARY_DATE == _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY.Max(y => y.SUMMARY_DATE))
                .AsNoTracking()
                .OrderBy(x => x.CONFIG)                
                .ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_DETAILS>> GetCompletenessDetails()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS.ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_DETAILS>> GetCompletenessDetailsByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS
                                   .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                                   .AsNoTracking()
                                   .OrderBy(x => x.NAME)
                                   .ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_DETAILS>> GetDataByConfigAndClassAndPropertyDef(CompletenessDetailsRequest completenessDetailsRequest)
        {
            //var query = _dbContext.FGIP_TAG_COMPLETENESS_DETAILS
            //                          .Where(x => x.CONFIG == completenessDetailsRequest.config);

            //// classificationName 조건 추가 (배열이 비어있지 않을 때만)
            //if (completenessDetailsRequest.classificationName != null && completenessDetailsRequest.classificationName.Any())
            //{
            //    query = query.Where(x => completenessDetailsRequest.classificationName.Contains(x.CLASS_NAME));
            //}

            //// propertyUID 조건 추가 (배열이 비어있지 않을 때만)
            //if (completenessDetailsRequest.propertyUID != null && completenessDetailsRequest.propertyUID.Any())
            //{
            //    query = query.Where(x => completenessDetailsRequest.propertyUID.Contains(x.PROPERTY_UID));
            //}

            //return await query.OrderBy(x => x.NAME).ToListAsync();

            string whereClause = $" AND TAGOBJ.CONFIG = '{completenessDetailsRequest.config}'";

            // classificationName 조건 추가 (배열이 비어있지 않을 때만)
            if (completenessDetailsRequest.classificationName != null && completenessDetailsRequest.classificationName.Any())
            {
                string classificationNames = string.Join("','", completenessDetailsRequest.classificationName.Select(x => x.Replace("'", "''")));
                whereClause += $" AND CLASS.STRVALUE IN ('{classificationNames}')";
            }

            // propertyUID 조건 추가 (배열이 비어있지 않을 때만)
            if (completenessDetailsRequest.propertyUID != null && completenessDetailsRequest.propertyUID.Any())
            {
                string propertyUIDs = string.Join("','", completenessDetailsRequest.propertyUID.Select(x => x.Replace("'", "''")));
                whereClause += $" AND TAGPROPERTY.PROPERTYDEFUID IN ('{propertyUIDs}')";
            }

            return await _dbContext
                           .FGIP_TAG_COMPLETENESS_DETAILS
                           .FromSqlRaw(@"
                SELECT 
                  TAGOBJ.OBID AS OBID, 
                  TAGOBJ.OBJUID AS UID, 
                  TAGOBJ.OBJNAME AS NAME, 
                  TAGOBJ.CONFIG AS CONFIG, 
                  '' AS DISCIPLINE, 
                  TAGCLASS.OBJNAME AS CLASS_NAME, 
                  TAGPROPERTY.PROPERTYDEFUID AS PROPERTY_UID, 
                  CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END AS PROPERTY_VALUE, 
                  PROPERTYUOM.OBJNAME AS PROPERTY_UOM 
                FROM 
                  DATAOBJ AS TAGOBJ 
                  INNER JOIN DATAOBJPR AS CLASS ON TAGOBJ.OBID = CLASS.OBJOBID 
                  AND CLASS.PROPERTYDEFUID = 'ARMTagClassName' 
                  AND CLASS.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN DATAREL AS TAGCLASSREL ON TAGOBJ.OBJUID = TAGCLASSREL.UID2 
                  AND TAGCLASSREL.DEFUID = 'SPFPrimaryClassification' 
                  AND TAGCLASSREL.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN DATAOBJ AS TAGCLASS ON TAGCLASSREL.UID1 = TAGCLASS.OBJUID 
                  AND TAGCLASS.OBJDEFUID = 'FDWTagClassification' 
                  AND TAGCLASS.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN DATAOBJPR AS TAGPROPERTY ON TAGOBJ.OBID = TAGPROPERTY.OBJOBID 
                  AND TAGPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYUOM ON TAGPROPERTY.UOM = PROPERTYUOM.OBJUID 
                  AND PROPERTYUOM.OBJDEFUID = 'UoMEnum' 
                  AND PROPERTYUOM.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYENUM ON TAGPROPERTY.STRVALUE = PROPERTYENUM.OBJUID 
                  AND PROPERTYENUM.OBJDEFUID = 'EnumEnum' 
                  AND PROPERTYENUM.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                WHERE 
                  TAGOBJ.OBJDEFUID = 'FDWTAG' 
                  AND TAGPROPERTY.STRVALUE != '' 
                  AND TAGOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'           
                " + whereClause).AsNoTracking().OrderBy(x => x.NAME).ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_PROPERTY>> GetAllProperty()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_PROPERTY.ToListAsync();
        }

        public async Task<List<FGIP_TAG_COMPLETENESS_PROPERTY>> GetMandatoryProperty()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_PROPERTY
                .Where(x => x.IS_MANDATORY == "Y")
                .OrderBy(x => x.CLASS_UID)
                .ThenBy(x => x.PROPERTY_DISPLAYNAME)
                .ToListAsync();
        }
        #endregion

        #region Private Methods
        public async Task<IEnumerable<FGIP_TAG_COMPLETENESS_DETAILS>> GetAllDataAsync()
        {
            return await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS.ToListAsync();
        }

        public async Task DeleteAllCompletenessDetailsDataAsync()
        {
            await _dbContext.Database.ExecuteSqlRawAsync("DELETE FROM FGIP_TAG_COMPLETENESS_DETAILS");
        }

        public async Task DeleteAllCompletenessPropertyDataAsync()
        {
            await _dbContext.Database.ExecuteSqlRawAsync("DELETE FROM FGIP_TAG_COMPLETENESS_PROPERTY");
        }

        public async Task DeleteCompletenessSummaryDataAsync()
        {
            DateTime now = DateTime.Now;
            var removeData = _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY
                .Where(x => x.SUMMARY_DATE == now.ToString("yyyy-MM-dd"));
            _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY.RemoveRange(removeData);
            //await _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY
            //    .Where(x => x.SUMMARY_DATE == now.ToString("yyyy-MM-dd"))
            //    .ExecuteDeleteAsync();
        }

        public async Task InsertDummyDataAsync()
        {
            // 1. Mandatory 속성 리스트
            var allPropertyList = await _dbContext
                .FGIP_TAG_COMPLETENESS_PROPERTY
                .FromSqlRaw(@"
                SELECT CLASS_UID, CLASS_NAME, PROPERTY_UID, PROPERTY_DISPLAYNAME, PROPERTY_DESCRIPTION, PROPERTY_SCOPEDBY, IS_MANDATORY
                    FROM (
                        SELECT 
                            '' AS CLASS_UID,
                            '' AS CLASS_NAME,
                            PROPERTYOBJ.OBJUID AS PROPERTY_UID,
                            PROPERTYDISPLAYNAME.STRVALUE AS PROPERTY_DISPLAYNAME,
                            PROPERTYOBJ.DESCRIPTION AS PROPERTY_DESCRIPTION,
                            '' AS PROPERTY_SCOPEDBY,
                            'Y' AS IS_MANDATORY,
                            CAST(DIORDER.STRVALUE AS INT) AS SORT_ORDER
                        FROM SCHEMAREL AS SECTION
                        INNER JOIN SCHEMAOBJPR AS DIMANDATORY
                            ON SECTION.OBID = DIMANDATORY.OBJOBID
                            AND DIMANDATORY.PROPERTYDEFUID = 'SPFMandatoryInd'
                            AND DIMANDATORY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJPR AS DIORDER
                            ON SECTION.OBID = DIORDER.OBJOBID
                            AND DIORDER.PROPERTYDEFUID = 'OrderValue'
                            AND DIORDER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAREL AS DIPROPERTY
                            ON SECTION.UID2 = DIPROPERTY.UID1
                            AND DIPROPERTY.DEFUID = 'SPFDisplayItemPropertyDef'
                            AND DIPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJ AS PROPERTYOBJ
                            ON DIPROPERTY.UID2 = PROPERTYOBJ.OBJUID
                            AND PROPERTYOBJ.OBJDEFUID = 'PropertyDef'
                            AND PROPERTYOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJPR AS PROPERTYDISPLAYNAME
                            ON PROPERTYOBJ.OBID = PROPERTYDISPLAYNAME.OBJOBID
                            AND PROPERTYDISPLAYNAME.PROPERTYDEFUID = 'DisplayName'
                            AND PROPERTYDISPLAYNAME.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        WHERE SECTION.UID1 = 'SCT_ARMFDWTagCommon_C-Section'
                            AND SECTION.DEFUID = 'SPFSectionDisplayItem'
                            AND SECTION.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                            AND DIMANDATORY.STRVALUE = 'True'
                    
                        UNION ALL 
                    
                        SELECT 
                            CLASS.OBJUID AS CLASS_UID,
                            CLASS.OBJNAME AS CLASS_NAME,
                            PROPERTYOBJ.OBJUID AS PROPERTY_UID,
                            CIDISPLAYAS.STRVALUE AS PROPERTY_DISPLAYNAME,
                            PROPERTYOBJ.DESCRIPTION AS PROPERTY_DESCRIPTION,
                            PROPERTYSCOPEDBY.UID2 AS PROPERTY_SCOPEDBY,
                            CASE CIMANDATORY.STRVALUE WHEN 'True' THEN 'Y' ELSE 'N' END AS IS_MANDATORY,
                            CAST(NULLIF('', '') AS INT) AS SORT_ORDER
                        FROM DATAOBJ AS CLASS
                        INNER JOIN SCHEMAREL AS CSOBJ
                            ON CSOBJ.UID2 = CLASS.OBJUID
                            AND CSOBJ.DEFUID = 'SPFColumnSetObjClass'
                            AND CSOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAREL AS CSCIREL
                            ON CSOBJ.UID1 = CSCIREL.UID1
                            AND CSCIREL.DEFUID = 'SPFColumnSetColumnItem'
                            AND CSCIREL.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        LEFT OUTER JOIN SCHEMAOBJPR AS CIMANDATORY
                            ON CSCIREL.OBID = CIMANDATORY.OBJOBID
                            AND CIMANDATORY.PROPERTYDEFUID = 'SPFCellMandatoryInd'
                            AND CIMANDATORY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        LEFT OUTER JOIN SCHEMAOBJPR AS CIDISPLAYAS
                            ON CSCIREL.OBID = CIDISPLAYAS.OBJOBID
                            AND CIDISPLAYAS.PROPERTYDEFUID = 'SPFColumnDisplayAs'
                            AND CIDISPLAYAS.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJ AS CIOBJ
                            ON CSCIREL.UID2 = CIOBJ.OBJUID
                            AND CIOBJ.OBJDEFUID = 'SPFColumnItem'
                            AND CIOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJPR AS PROPERTYNAME
                            ON CIOBJ.OBID = PROPERTYNAME.OBJOBID
                            AND PROPERTYNAME.PROPERTYDEFUID = 'SPFCIPropertyDefUID'
                            AND PROPERTYNAME.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJ AS PROPERTYOBJ
                            ON PROPERTYNAME.STRVALUE = PROPERTYOBJ.OBJUID
                            AND PROPERTYOBJ.OBJDEFUID = 'PropertyDef'
                            AND PROPERTYOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJPR AS PROPERTYDISPLAYNAME
                            ON PROPERTYOBJ.OBID = PROPERTYDISPLAYNAME.OBJOBID
                            AND PROPERTYDISPLAYNAME.PROPERTYDEFUID = 'DisplayName'
                            AND PROPERTYDISPLAYNAME.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAREL AS PROPERTYSCOPEDBY
                            ON PROPERTYOBJ.OBJUID = PROPERTYSCOPEDBY.UID1
                            AND PROPERTYSCOPEDBY.DEFUID = 'ScopedBy'
                            AND PROPERTYSCOPEDBY.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        WHERE CLASS.OBJDEFUID = 'FDWTagClassification'
                            AND CLASS.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                    ) AS CombinedResults
                    
                    ORDER BY 
                        CASE WHEN SORT_ORDER = 0 OR SORT_ORDER IS NULL THEN 1 ELSE 0 END, 
                        SORT_ORDER, 
                        PROPERTY_DISPLAYNAME
                ").AsNoTracking().ToListAsync();

            // 2. 태그 입력 클래스 속성 리스트
            var tagClassPropertyAndValueList = await _dbContext
                .FGIP_TAG_COMPLETENESS_DETAILS
                .FromSqlRaw(@"
                SELECT 
                  TAGOBJ.OBID AS OBID, 
                  TAGOBJ.OBJUID AS UID, 
                  TAGOBJ.OBJNAME AS NAME, 
                  TAGOBJ.CONFIG AS CONFIG, 
                  TAGDISCIPLINEOBJ.OBJNAME AS DISCIPLINE, 
                  TAGCLASS.OBJNAME AS CLASS_NAME, 
                  TAGPROPERTY.PROPERTYDEFUID AS PROPERTY_UID, 
                  CASE WHEN PROPERTYENUM.OBJNAME IS NOT NULL THEN PROPERTYENUM.OBJNAME ELSE TAGPROPERTY.STRVALUE END AS PROPERTY_VALUE, 
                  PROPERTYUOM.OBJNAME AS PROPERTY_UOM 
                FROM 
                  DATAOBJ AS TAGOBJ 
                  INNER JOIN DATAOBJPR AS CLASS ON TAGOBJ.OBID = CLASS.OBJOBID 
                  AND CLASS.PROPERTYDEFUID = 'ARMTagClassName' 
                  AND CLASS.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  INNER JOIN DATAREL AS TAGCLASSREL ON TAGOBJ.OBJUID = TAGCLASSREL.UID2 
                  AND TAGCLASSREL.DEFUID = 'SPFPrimaryClassification' 
                  AND TAGCLASSREL.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN DATAOBJ AS TAGCLASS ON TAGCLASSREL.UID1 = TAGCLASS.OBJUID 
                  AND TAGCLASS.OBJDEFUID = 'FDWTagClassification' 
                  AND TAGCLASS.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  INNER JOIN DATAOBJPR AS TAGDISCIPLINE ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID 
                  AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline' 
                  AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  INNER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID 
                  AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum' 
                  AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN DATAOBJPR AS TAGPROPERTY ON TAGOBJ.OBID = TAGPROPERTY.OBJOBID 
                  AND TAGPROPERTY.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYUOM ON TAGPROPERTY.UOM = PROPERTYUOM.OBJUID 
                  AND PROPERTYUOM.OBJDEFUID = 'UoMEnum' 
                  AND PROPERTYUOM.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                  LEFT OUTER JOIN SCHEMAOBJ AS PROPERTYENUM ON TAGPROPERTY.STRVALUE = PROPERTYENUM.OBJUID 
                  AND PROPERTYENUM.OBJDEFUID = 'EnumEnum' 
                  AND PROPERTYENUM.TERMINATIONDATE = '9999/12/31-23:59:59:999' 
                WHERE 
                  TAGOBJ.OBJDEFUID = 'FDWTAG' 
                  AND TAGDISCIPLINEOBJ.OBJNAME IN (
                    'Piping', 'Electrical', 'Instrument', 
                    'Civil', 'Architecture', 'Machinery', 
                    'Stationary', 'Fire Fighting'
                  ) 
                  AND TAGPROPERTY.STRVALUE != ''                   
                ").AsNoTracking().ToListAsync();

            try
            {
                if (tagClassPropertyAndValueList.Any())
                {
                    // FGIP_TAG_COMPLETENESS_PROPERTY
                    _dbContext.FGIP_TAG_COMPLETENESS_PROPERTY.AddRange(allPropertyList);

                    // FGIP_TAG_COMPLETENESS_SUMMARY
                    DateTime now = DateTime.Now;
                    var mandatoryClassPropertySet = new HashSet<(string CLASS_NAME, string PROPERTY_UID)>(
                        allPropertyList
                            .Where(m => m.IS_MANDATORY == "Y")
                            .Select(m => (m.CLASS_NAME, m.PROPERTY_UID))
                    );

                    var mandatoryCommonPropertySet = new HashSet<(string CLASS_NAME, string PROPERTY_UID)>(
                        allPropertyList
                            .Where(m => m.IS_MANDATORY == "Y" && m.CLASS_UID == "")
                            .Select(m => (m.CLASS_NAME, m.PROPERTY_UID))
                    );

                    var groupedCompletenessRawData = tagClassPropertyAndValueList
                        .GroupBy(r => new { r.CONFIG, r.DISCIPLINE, r.CLASS_NAME })
                        .Select(g => new FGIP_TAG_COMPLETENESS_SUMMARY
                        {
                            SUMMARY_DATE = now.ToString("yyyy-MM-dd"),
                            CONFIG = g.Key.CONFIG,
                            DISCIPLINE = g.Key.DISCIPLINE,
                            CLASS_NAME = g.Key.CLASS_NAME,
                            COMPLETENESS_COUNT = g.Count(x => mandatoryClassPropertySet.Contains((g.Key.CLASS_NAME, x.PROPERTY_UID)))
                                            + g.Count(x => mandatoryCommonPropertySet.Contains(("", x.PROPERTY_UID))),
                            TOTAL_COUNT = g.Count(x => x.PROPERTY_UID == "Name")
                                            * (mandatoryClassPropertySet.Count(m => m.CLASS_NAME == g.Key.CLASS_NAME) + mandatoryCommonPropertySet.Count()),
                        })
                        .ToList();

                    groupedCompletenessRawData = groupedCompletenessRawData
                        .GroupBy(x => new { x.SUMMARY_DATE, x.CONFIG, x.DISCIPLINE, x.CLASS_NAME })
                        .Select(g => g.First())  
                        .ToList();

                    await _dbContext.FGIP_TAG_COMPLETENESS_SUMMARY.AddRangeAsync(groupedCompletenessRawData);

                    var filteredList = tagClassPropertyAndValueList
                        .Where(x => (mandatoryClassPropertySet.Contains((x.CLASS_NAME, x.PROPERTY_UID)) || mandatoryCommonPropertySet.Contains(("", x.PROPERTY_UID))))
                        .ToList();

                    await _dbContext.FGIP_TAG_COMPLETENESS_DETAILS.AddRangeAsync(filteredList);

                    _dbContext.SaveChanges();
                }
                else
                {
                    return;
                }
            }
            catch (Exception ex)
            {
                string logMessage = $"[Error] {ex.Message}\n" +
                        $"Source: {ex.Source}\n" +
                        $"TargetSite: {ex.TargetSite}\n" +
                        $"StackTrace: {ex.StackTrace}";

                if (ex.InnerException != null)
                {
                    logMessage += $"\n[InnerException] {ex.InnerException.Message}\n" +
                                  $"Inner StackTrace: {ex.InnerException.StackTrace}";
                }
                _logger.LogError(logMessage);
            }
        }
        #endregion
    }
}
