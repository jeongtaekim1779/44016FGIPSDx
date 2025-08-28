using ARMCustomAPI.Data;
using ARMCustomAPI.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Services
{
    public class ConsistencyDataService
    {
        private readonly ApplicationDbContext _dbContext;

        public ConsistencyDataService(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        #region Implemented Methods
        public async Task RefreshConsistencyDataAsync()
        {
            using var transaction = await _dbContext.Database.BeginTransactionAsync();

            try
            {
                await DeleteAllConsistencyDetailsDataAsync();
                await DeleteConsistencySummaryDataAsync();
                await InsertDummyDataAsync();
                await transaction.CommitAsync();
            }
            catch (Exception exception)
            {
                await transaction.RollbackAsync();
                throw;
            }
        }

        public async Task<List<FGIP_TAG_CONSISTENCY_SUMMARY>> GetConsistencySummary()
        {
            return await _dbContext.FGIP_TAG_CONSISTENCY_SUMMARY
                .Where(x => x.SUMMARY_DATE == _dbContext.FGIP_TAG_CONSISTENCY_SUMMARY.Max(y => y.SUMMARY_DATE))
                .OrderBy(x => x.CONFIG)
                .ToListAsync();
        }

        public async Task<List<FGIP_TAG_CONSISTENCY_DETAILS>> GetConsistencyDetails()
        {
            return await _dbContext.FGIP_TAG_CONSISTENCY_DETAILS.ToListAsync();
        }

        public async Task<List<FGIP_TAG_CONSISTENCY_DETAILS>> GetConsistencyDetailsByConfigAndDiscipline(string config, string discipline)
        {
            return await _dbContext.FGIP_TAG_CONSISTENCY_DETAILS
                                   .Where(x => x.CONFIG == config && x.DISCIPLINE == discipline)
                                   .OrderBy(x => x.NAME)
                                   .ToListAsync();
        }
        #endregion

        #region Private Methods
        public async Task<IEnumerable<FGIP_TAG_CONSISTENCY_DETAILS>> GetAllDataAsync()
        {
            return await _dbContext.FGIP_TAG_CONSISTENCY_DETAILS.ToListAsync();
        }

        public async Task DeleteAllConsistencyDetailsDataAsync()
        {
            await _dbContext.Database.ExecuteSqlRawAsync("DELETE FROM FGIP_TAG_CONSISTENCY_DETAILS");
        }

        public async Task DeleteConsistencySummaryDataAsync()
        {
            DateTime now = DateTime.Now;
            var removeData = _dbContext.FGIP_TAG_CONSISTENCY_SUMMARY
                .Where(x => x.SUMMARY_DATE == now.ToString("yyyy-MM-dd"));
            _dbContext.FGIP_TAG_CONSISTENCY_SUMMARY.RemoveRange(removeData);
        }

        // 3. 더미 데이터 삽입
        public async Task InsertDummyDataAsync()
        {
            // 1. Master Tag 기준 데이터
            var consistencyRawData = await _dbContext
                .FGIP_TAG_CONSISTENCY_DETAILS
                .FromSqlRaw(@"
                    SELECT TAGOBJ.OBID AS OBID
                        , TAGOBJ.OBJUID AS UID
                        , TAGOBJ.OBJNAME AS NAME
                        , TAGOBJ.CONFIG AS CONFIG
                        , TAGDISCIPLINEOBJ.OBJNAME AS DISCIPLINE
                        , '' AS SPID_YN
                        , '' AS S3D_YN
                    	, '' AS EXT_YN
                        , CASE WHEN TAGIGNOREYN.STRVALUE = 'True' THEN 'Y' ELSE 'N' END AS IGNORE_YN
                        , TAGIGNORECOMMENT.STRVALUE AS IGNORE_COMMENT
                    FROM DATAOBJ AS TAGOBJ
                        LEFT OUTER JOIN DATAOBJPR AS TAGIGNOREYN
                            ON TAGOBJ.OBID = TAGIGNOREYN.OBJOBID
                            AND TAGIGNOREYN.PROPERTYDEFUID = 'ARMTagIgnoreInconsistency'
                            AND TAGIGNOREYN.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        LEFT OUTER JOIN DATAOBJPR AS TAGIGNORECOMMENT
                            ON TAGOBJ.OBID = TAGIGNORECOMMENT.OBJOBID
                            AND TAGIGNORECOMMENT.PROPERTYDEFUID = 'ARMTagIgnoreComment'
                            AND TAGIGNORECOMMENT.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN DATAOBJPR AS TAGDISCIPLINE
                            ON TAGOBJ.OBID = TAGDISCIPLINE.OBJOBID
                            AND TAGDISCIPLINE.PROPERTYDEFUID = 'ARMSENADiscipline'
                            AND TAGDISCIPLINE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                        INNER JOIN SCHEMAOBJ AS TAGDISCIPLINEOBJ
                            ON TAGDISCIPLINE.STRVALUE = TAGDISCIPLINEOBJ.OBJUID
                            AND TAGDISCIPLINEOBJ.OBJDEFUID = 'EnumEnum'
                            AND TAGDISCIPLINEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                    WHERE TAGOBJ.OBJDEFUID = 'FDWTAG'
                        AND TAGDISCIPLINEOBJ.OBJNAME IN ('Piping', 'Electrical', 'Instrument', 'Civil', 'Architecture', 'Machinery', 'Stationary', 'Fire Fighting')
                ").AsNoTracking().ToListAsync();

            var queryTagSPPIDRels = @"
                    SELECT DOCREV.CONFIG AS CONFIG
                	, DOCREV.OBJUID AS DOCUID
                	, DOCREVTAG.UID2 AS TAGUID
                	FROM DOCOBJ AS DOCREV
                		INNER JOIN DOCOBJPR AS DOCREVSTATE
                			ON DOCREV.OBID = DOCREVSTATE.OBJOBID
                			AND DOCREVSTATE.PROPERTYDEFUID = 'SPFRevState'
                			AND DOCREVSTATE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCREL DOCREVVER
                			ON DOCREV.OBJUID = DOCREVVER.UID1
                			AND DOCREVVER.DEFUID = 'SPFRevisionVersions'
                			AND DOCREVVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJ AS DOCVER
                			ON DOCREVVER.UID2 = DOCVER.OBJUID
                            AND DOCVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJPR AS DOCVERLATEST
                			ON DOCVER.OBID = DOCVERLATEST.OBJOBID
                			AND DOCVERLATEST.PROPERTYDEFUID = 'SPFIsDocVersionSuperseded'
                			AND DOCVERLATEST.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJPR AS DOCVERTYPE
                			ON DOCVER.OBID = DOCVERTYPE.OBJOBID
                			AND DOCVERTYPE.PROPERTYDEFUID = 'SPFNDocType'
                			AND DOCVERTYPE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCREVTAG
                			ON DOCREV.OBJUID = DOCREVTAG.UID1
                			AND DOCREVTAG.DEFUID = 'FDWDocRevTag'
                			AND DOCREVTAG.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                	WHERE DOCREV.OBJDEFUID = 'FDWDocumentRevision'
                		AND DOCREV.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		AND DOCREVSTATE.STRVALUE IN ('e1WORKING', 'e1CURRENT')
                		AND DOCVERLATEST.STRVALUE = 'False'
                		AND DOCVERTYPE.STRVALUE = 'Piping & Instrument Diagram'
                ";

            var resultTagSPPIDRels = await _dbContext
                .ConsistencyTagDocRel
                .FromSqlRaw(queryTagSPPIDRels)
                .AsNoTracking()
                .ToListAsync();

            var queryTagSP3DRels = @"
                    SELECT DOCREV.CONFIG AS CONFIG
                	, DOCREV.OBJUID AS DOCUID
                	, DOCREVTAG.UID2 AS TAGUID
                	FROM DOCOBJ AS DOCREV
                		INNER JOIN DOCOBJPR AS DOCREVSTATE
                			ON DOCREV.OBID = DOCREVSTATE.OBJOBID
                			AND DOCREVSTATE.PROPERTYDEFUID = 'SPFRevState'
                			AND DOCREVSTATE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCREL DOCREVVER
                			ON DOCREV.OBJUID = DOCREVVER.UID1
                			AND DOCREVVER.DEFUID = 'SPFRevisionVersions'
                			AND DOCREVVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJ AS DOCVER
                			ON DOCREVVER.UID2 = DOCVER.OBJUID
                		INNER JOIN DOCOBJPR AS DOCVERLATEST
                			ON DOCVER.OBID = DOCVERLATEST.OBJOBID
                			AND DOCVERLATEST.PROPERTYDEFUID = 'SPFIsDocVersionSuperseded'
                			AND DOCVERLATEST.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCVERFILE
                			ON DOCVER.OBJUID = DOCVERFILE.UID2
                			AND DOCVERFILE.DEFUID = 'SPFFileComposition'
                			AND DOCVERFILE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAOBJ AS FILEOBJ
                			ON DOCVERFILE.UID1 = FILEOBJ.OBJUID
                			AND FILEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS FILEEXT
                			ON FILEOBJ.OBJUID = FILEEXT.UID1
                			AND FILEEXT.DEFUID = 'SPFFileFileType'
                			AND FILEEXT.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCREVTAG
                			ON DOCREV.OBJUID = DOCREVTAG.UID1
                			AND DOCREVTAG.DEFUID = 'FDWDocRevTag'
                			AND DOCREVTAG.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                	WHERE DOCREV.OBJDEFUID = 'FDWDocumentRevision'
                		AND DOCREV.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		AND DOCREVSTATE.STRVALUE IN ('e1WORKING', 'e1CURRENT')
                		AND DOCVERLATEST.STRVALUE = 'False'
                		AND FILEEXT.UID2 = 'FT_zvf'
                ";

            var resultTagSP3DRels = await _dbContext
                .ConsistencyTagDocRel
                .FromSqlRaw(queryTagSP3DRels)
                .AsNoTracking()
                .ToListAsync();

            var queryTagSP3DRelsForCivilAndArchitecture = @"
                    SELECT DISTINCT DOCREV.CONFIG AS CONFIG
                	, DOCREV.OBJUID AS DOCUID
                	, TAGOBJPR.STRVALUE AS TAGUID
                	FROM DOCOBJ AS DOCREV
                		INNER JOIN DOCOBJPR AS DOCREVSTATE
                			ON DOCREV.OBID = DOCREVSTATE.OBJOBID
                			AND DOCREVSTATE.PROPERTYDEFUID = 'SPFRevState'
                			AND DOCREVSTATE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCREL DOCREVVER
                			ON DOCREV.OBJUID = DOCREVVER.UID1
                			AND DOCREVVER.DEFUID = 'SPFRevisionVersions'
                			AND DOCREVVER.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DOCOBJ AS DOCVER
                			ON DOCREVVER.UID2 = DOCVER.OBJUID
                		INNER JOIN DOCOBJPR AS DOCVERLATEST
                			ON DOCVER.OBID = DOCVERLATEST.OBJOBID
                			AND DOCVERLATEST.PROPERTYDEFUID = 'SPFIsDocVersionSuperseded'
                			AND DOCVERLATEST.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCVERFILE
                			ON DOCVER.OBJUID = DOCVERFILE.UID2
                			AND DOCVERFILE.DEFUID = 'SPFFileComposition'
                			AND DOCVERFILE.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAOBJ AS FILEOBJ
                			ON DOCVERFILE.UID1 = FILEOBJ.OBJUID
                			AND FILEOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS FILEEXT
                			ON FILEOBJ.OBJUID = FILEEXT.UID1
                			AND FILEEXT.DEFUID = 'SPFFileFileType'
                			AND FILEEXT.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAREL AS DOCREVTAG
                			ON DOCREV.OBJUID = DOCREVTAG.UID1
                			AND DOCREVTAG.DEFUID = 'FDWDocRevTag'
                			AND DOCREVTAG.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAOBJ AS TAGOBJ
                			ON DOCREVTAG.UID2 = TAGOBJ.OBJUID
                			AND TAGOBJ.OBJDEFUID = 'FDWTAG'
                			AND TAGOBJ.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		INNER JOIN DATAOBJPR AS TAGOBJPR
                			ON TAGOBJ.OBID = TAGOBJPR.OBJOBID
                			AND TAGOBJPR.PROPERTYDEFUID = 'ARMConsistencyTag'
                			AND TAGOBJPR.TERMINATIONDATE = '9999/12/31-23:59:59:999'							
                	WHERE DOCREV.OBJDEFUID = 'FDWDocumentRevision'
                		AND DOCREV.TERMINATIONDATE = '9999/12/31-23:59:59:999'
                		AND DOCREVSTATE.STRVALUE IN ('e1WORKING', 'e1CURRENT')
                		AND DOCVERLATEST.STRVALUE = 'False'
                		AND FILEEXT.UID2 = 'FT_zvf'
						AND TAGOBJPR.STRVALUE != ''
						AND TAGOBJPR.STRVALUE != 'N/A'
                ";

            var resultTagSP3DRelsForCivilAndArchitecture = await _dbContext
                .ConsistencyTagDocRel
                .FromSqlRaw(queryTagSP3DRelsForCivilAndArchitecture)
                .AsNoTracking()
                .ToListAsync();

            var dictionaryTagSPPIDRels = resultTagSPPIDRels
                .GroupBy(item => (item.CONFIG, item.TAGUID))
                .ToDictionary(group => group.Key, group => group.First());
            var dictionaryTagSP3DRels = resultTagSP3DRels
                .GroupBy(item => (item.CONFIG, item.TAGUID))
                .ToDictionary(group => group.Key, group => group.First());
            var dictionaryTagSP3DRelsForCivilAndArchitecture = resultTagSP3DRelsForCivilAndArchitecture
                .GroupBy(item => (item.CONFIG, item.TAGUID))
                .ToDictionary(group => group.Key, group => group.First());

            List<string> ignoreSPIDList = new List<string>() { "Electrical", "Civil", "Architecture" };
            foreach (var masterTagRow in consistencyRawData)
            {
                // UPDATE SPID_YN
                if (dictionaryTagSPPIDRels.ContainsKey((masterTagRow.CONFIG, masterTagRow.UID)))
                {
                    masterTagRow.SPID_YN = "Y";
                }
                else
                {
                    masterTagRow.SPID_YN = "N";
                }

                // UPDATE S3D_YN
                if (masterTagRow.DISCIPLINE == "Civil" || masterTagRow.DISCIPLINE == "Architecture")
                {
                    if (dictionaryTagSP3DRelsForCivilAndArchitecture.ContainsKey((masterTagRow.CONFIG, masterTagRow.NAME)))
                    {
                        masterTagRow.S3D_YN = "Y";
                    }
                    else
                    {
                        masterTagRow.S3D_YN = "N";
                    }
                }
                else
                {
                    if (dictionaryTagSP3DRels.ContainsKey((masterTagRow.CONFIG, masterTagRow.UID)))
                    {
                        masterTagRow.S3D_YN = "Y";
                    }
                    else
                    {
                        masterTagRow.S3D_YN = "N";
                    }
                }


                // UPDATE EXT_YN
                if (ignoreSPIDList.Contains(masterTagRow.DISCIPLINE))
                {
                    if (masterTagRow.IGNORE_YN == "Y" || (masterTagRow.IGNORE_YN == "N" && masterTagRow.S3D_YN == "Y"))
                    {
                        masterTagRow.EXT_YN = "Y";
                    }
                    else
                    {
                        masterTagRow.EXT_YN = "N";
                    }
                }
                else
                {
                    if (masterTagRow.IGNORE_YN == "Y" || (masterTagRow.IGNORE_YN == "N" && masterTagRow.SPID_YN == "Y" && masterTagRow.S3D_YN == "Y"))
                    {
                        masterTagRow.EXT_YN = "Y";
                    }
                    else
                    {
                        masterTagRow.EXT_YN = "N";
                    }
                }
            }

            // FGIP_CONSISTENCY_TAG_DETAILS
            await _dbContext.FGIP_TAG_CONSISTENCY_DETAILS.AddRangeAsync(consistencyRawData);  // 더미 데이터 삽입

            // FGIP_CONSISTENCY_TAG_SUMMARY
            DateTime now = DateTime.Now;
            var groupedConsistencyRawData = consistencyRawData
                .GroupBy(r => new { r.CONFIG, r.DISCIPLINE })
                .Select(g => new FGIP_TAG_CONSISTENCY_SUMMARY
                 {
                    SUMMARY_DATE = now.ToString("yyyy-MM-dd"),
                    CONFIG = g.Key.CONFIG,
                    DISCIPLINE = g.Key.DISCIPLINE,
                    EXT_Y_COUNT = g.Count(x => x.EXT_YN == "Y"),
                    EXT_N_COUNT = g.Count(x => x.EXT_YN == "N"),
                    TOTAL_COUNT = g.Count()
                })
                .ToList();

            _dbContext.FGIP_TAG_CONSISTENCY_SUMMARY.AddRange(groupedConsistencyRawData);
            _dbContext.SaveChanges();

            await _dbContext.SaveChangesAsync();  // 변경 사항 저장
        }
        #endregion
    }
}
